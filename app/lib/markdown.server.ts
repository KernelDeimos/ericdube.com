// Renders a comment's markdown to safe HTML. Server-only and the single place
// markdown becomes HTML, so the Preview tab (which calls this over the wire) is
// byte-identical to what's displayed. Untrusted input: marked produces HTML,
// then sanitize-html strips everything not on the allow-list — raw <script>,
// event handlers, javascript: URLs, and any <img> that isn't one of our own
// uploaded comment images.
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

marked.setOptions({ gfm: true, breaks: true });

// Our uploaded images are served from here; nothing else is allowed as an <img>.
const IMG_SRC = /^\/pages\/comment-image\/[A-Za-z0-9_-]+\.(?:jpg|png|gif|webp)$/;

export function renderComment(markdown: string): string {
  const rawHtml = marked.parse(markdown ?? '', { async: false }) as string;
  return sanitizeHtml(rawHtml, {
    allowedTags: [
      'p', 'br', 'strong', 'em', 'del', 's', 'blockquote',
      'ul', 'ol', 'li', 'code', 'pre', 'a', 'img', 'h3', 'h4', 'hr',
    ],
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt'],
    },
    // Links: only http(s)/mailto; images: only our own upload path.
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: 'nofollow ugc noopener noreferrer', target: '_blank' },
      }),
    },
    exclusiveFilter: (frame) =>
      frame.tag === 'img' && !(frame.attribs.src && IMG_SRC.test(frame.attribs.src)),
    disallowedTagsMode: 'discard',
  });
}
