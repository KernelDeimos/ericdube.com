// Limits shared by the comment form (client: input maxLength) and the server
// validation. Kept in a plain module — NOT comments.server.ts — so the client
// bundle can import them without pulling in the server-only DB code.
export const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
export const MAX_BODY_CHARS = 5000;
export const MAX_AUTHOR_CHARS = 80;
