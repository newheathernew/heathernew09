// Responsive images, added 2026-12-11.
//
// Runs after the build, over the finished pages in dist/. Source images and
// source HTML are never touched, so a new case study gets all of this without
// anyone remembering to do it. For every local <img> it:
//
//   1. adds width and height, so the browser reserves the space and nothing
//      jumps while the page loads;
//   2. writes WebP copies at a few widths next to the original and points
//      srcset at them, with a sizes value read from the grid cell the image
//      sits in, so a phone downloads a phone-sized file;
//   3. loads images lazily, except the first image in <main>, which is
//      usually the hero and is fetched first instead.
//
// The original file stays as src, so anything that cannot use srcset still
// works. Encoded copies are cached by content hash in node_modules/.cache, so
// only new or changed images cost time on later builds.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { Parser } from 'htmlparser2';
import { globSync } from 'glob';

const WIDTHS = [480, 800, 1200, 1600, 2400];
const QUALITY = 78;
const RASTER = /\.(png|jpe?g|webp)$/i;
const CACHE = path.resolve('node_modules/.cache/responsive-images');

// The browser picks a file from srcset using sizes, before it knows the
// layout, so sizes has to describe the slot. Bauhaus grid cells say how wide
// they are in their class; anything else is treated as full width, because
// guessing too big costs a few kilobytes and guessing too small looks blurry.
const PHONE = '(max-width: 600px) 100vw';
function sizesFor(classes: string[]): string {
  const span = (n: number) => classes.some((c) => c === `span-col-${n}`);
  if (span(4) || span(3)) return `${PHONE}, min(100vw, 1400px)`;
  if (span(2)) return `${PHONE}, min(50vw, 700px)`;
  if (span(1)) return `${PHONE}, (max-width: 900px) 50vw, min(25vw, 350px)`;
  return `${PHONE}, min(100vw, 1400px)`;
}

// Lets width/height reserve space without fighting the stylesheets: :where()
// has zero specificity, so any rule that sets a height still wins.
const RESERVE_CSS = '<style id="img-reserve">:where(img[width][height]){height:auto}</style>';

type Found = {
  start: number;
  end: number;
  attrs: Record<string, string>;
  classes: string[];
  inMain: boolean;
};

function findImages(html: string): Found[] {
  const found: Found[] = [];
  const stack: { name: string; classes: string[] }[] = [];
  let mainDepth = -1;
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === 'img') {
          found.push({
            start: parser.startIndex,
            end: parser.endIndex,
            attrs,
            classes: stack.flatMap((s) => s.classes),
            inMain: mainDepth !== -1,
          });
          return;
        }
        if (name === 'main' && mainDepth === -1) mainDepth = stack.length;
        stack.push({ name, classes: (attrs.class || '').split(/\s+/).filter(Boolean) });
      },
      onclosetag(name, implied) {
        if (name === 'img') return;
        // Void elements other than img never sit on the stack.
        if (
          [
            'br',
            'hr',
            'input',
            'meta',
            'link',
            'source',
            'wbr',
            'area',
            'col',
            'embed',
            'track',
            'base',
            'param',
          ].includes(name)
        )
          return;
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i].name === name) {
            stack.length = i;
            break;
          }
        }
        if (mainDepth !== -1 && stack.length <= mainDepth) mainDepth = -1;
        void implied;
      },
    },
    { decodeEntities: true, recognizeSelfClosing: true }
  );
  parser.write(html);
  parser.end();
  return found;
}

async function variantsFor(file: string, dist: string) {
  const buf = fs.readFileSync(file);
  const meta = await sharp(buf).metadata();
  if (!meta.width || !meta.height) return null;
  // EXIF-rotated photos report their stored size; the browser shows them turned.
  const turned = (meta.orientation || 1) >= 5;
  const width = turned ? meta.height : meta.width;
  const height = turned ? meta.width : meta.height;
  // Resizing would keep only the first frame of an animation, so animated
  // images get their dimensions but no resized copies.
  if ((meta.pages || 1) > 1) return { width, height, out: [] as { w: number; url: string }[] };
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
  const targets = WIDTHS.filter((w) => w < width);
  // Always include one copy at (capped) full width, so the largest slot is covered.
  targets.push(Math.min(width, WIDTHS[WIDTHS.length - 1]));
  const rel = path.relative(dist, file);
  const base = rel.replace(RASTER, '');
  const out: { w: number; url: string }[] = [];
  for (const w of [...new Set(targets)]) {
    const name = `${base}-${w}w.webp`;
    const dest = path.join(dist, name);
    const cached = path.join(CACHE, `${hash}-${w}.webp`);
    if (!fs.existsSync(cached)) {
      fs.mkdirSync(CACHE, { recursive: true });
      await sharp(buf)
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toFile(cached);
    }
    if (!fs.existsSync(dest)) fs.copyFileSync(cached, dest);
    out.push({ w, url: '/' + name.split(path.sep).map(encodeURIComponent).join('/') });
  }
  return { width, height, out };
}

function setAttr(tag: string, name: string, value: string) {
  const re = new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, 'i');
  const attr = ` ${name}="${value}"`;
  return re.test(tag)
    ? tag.replace(re, attr)
    : tag.replace(/\s*\/?>$/, (end) => `${attr}${end.includes('/') ? ' />' : '>'}`);
}

export default function responsiveImages() {
  let dist = '';
  return {
    name: 'responsive-images',
    apply: 'build' as const,
    configResolved(config: { root: string; build: { outDir: string } }) {
      dist = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const memo = new Map<string, Awaited<ReturnType<typeof variantsFor>>>();
      let images = 0;
      for (const page of globSync('**/*.html', { cwd: dist })) {
        const file = path.join(dist, page);
        let html = fs.readFileSync(file, 'utf8');
        const imgs = findImages(html);
        let firstInMain = true;
        // Rewrite from the end so earlier offsets stay valid.
        const edits: { start: number; end: number; tag: string }[] = [];
        for (const img of imgs) {
          const src = img.attrs.src || '';
          const hero = img.inMain && firstInMain;
          if (img.inMain) firstInMain = false;
          let tag = html.slice(img.start, img.end + 1);
          if (!/^\/[^/]/.test(src) || src.includes('${')) continue;
          const local = path.join(dist, decodeURIComponent(src.split(/[?#]/)[0]));
          if (!fs.existsSync(local)) continue;
          if (RASTER.test(local)) {
            if (!memo.has(local)) memo.set(local, await variantsFor(local, dist));
            const v = memo.get(local);
            if (v) {
              if (!img.attrs.width && !img.attrs.height) {
                tag = setAttr(tag, 'width', String(v.width));
                tag = setAttr(tag, 'height', String(v.height));
              }
              if (!img.attrs.srcset && v.out.length) {
                tag = setAttr(tag, 'srcset', v.out.map((o) => `${o.url} ${o.w}w`).join(', '));
                tag = setAttr(tag, 'sizes', img.attrs.sizes || sizesFor(img.classes));
              }
              images++;
            }
          } else if (/\.gif$/i.test(local) && !img.attrs.width && !img.attrs.height) {
            const m = await sharp(local, { animated: false }).metadata();
            if (m.width && m.height) {
              tag = setAttr(tag, 'width', String(m.width));
              tag = setAttr(tag, 'height', String(m.height));
            }
          }
          if (hero) {
            if (!img.attrs.fetchpriority) tag = setAttr(tag, 'fetchpriority', 'high');
          } else if (!img.attrs.loading) {
            tag = setAttr(tag, 'loading', 'lazy');
          }
          if (!img.attrs.decoding) tag = setAttr(tag, 'decoding', 'async');
          edits.push({ start: img.start, end: img.end, tag });
        }
        for (const e of edits.reverse())
          html = html.slice(0, e.start) + e.tag + html.slice(e.end + 1);
        if (!html.includes('id="img-reserve"'))
          html = html.replace('</head>', `${RESERVE_CSS}</head>`);
        fs.writeFileSync(file, html);
      }
      console.log(`responsive-images: ${images} images across ${memo.size} files`);
    },
  };
}
