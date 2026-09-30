/**
 * Centralized MarkdownV2 formatting and escaping engine for Telegram Bot V2.
 * Strictly adheres to Telegram Bot API character escaping specifications.
 */

// Characters requiring backslash escape in Telegram MarkdownV2 outside code/pre blocks
const MARKDOWN_V2_SPECIAL_CHARS = /[_*[\]()~`>#+\-=|{}.!\\]/g;

// Characters requiring backslash escape inside inline code and pre blocks (` and \)
const CODE_SPECIAL_CHARS = /[`\\]/g;

/**
 * Escapes standard text for Telegram MarkdownV2 format
 * @param {string|number} text
 * @returns {string} Safe escaped MarkdownV2 string
 */
function escape(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(MARKDOWN_V2_SPECIAL_CHARS, '\\$&');
}

/**
 * Escapes text inside inline code or preformatted blocks
 * @param {string|number} codeText
 * @returns {string}
 */
function escapeCode(codeText) {
  if (codeText === null || codeText === undefined) return '';
  return String(codeText).replace(CODE_SPECIAL_CHARS, '\\$&');
}

/**
 * Formats text as Bold in MarkdownV2: *bold text*
 * @param {string} text - Raw or already escaped text (will escape if raw)
 * @param {boolean} [alreadyEscaped=false]
 * @returns {string}
 */
function bold(text, alreadyEscaped = false) {
  const content = alreadyEscaped ? text : escape(text);
  return `*${content}*`;
}

/**
 * Formats text as Italic in MarkdownV2: _italic text_
 * @param {string} text
 * @param {boolean} [alreadyEscaped=false]
 * @returns {string}
 */
function italic(text, alreadyEscaped = false) {
  const content = alreadyEscaped ? text : escape(text);
  return `_${content}_`;
}

/**
 * Formats text as Inline Code in MarkdownV2: `code`
 * @param {string} text
 * @returns {string}
 */
function code(text) {
  return `\`${escapeCode(text)}\``;
}

/**
 * Formats text as Preformatted Code Block: ```lang\ncode\n```
 * @param {string} text
 * @param {string} [language='']
 * @returns {string}
 */
function pre(text, language = '') {
  const langHeader = language ? escapeCode(language) : '';
  return `\`\`\`${langHeader}\n${escapeCode(text)}\n\`\`\``;
}

/**
 * Formats an inline hyperlink in MarkdownV2: [text](url)
 * @param {string} text
 * @param {string} url
 * @param {boolean} [alreadyEscaped=false]
 * @returns {string}
 */
function link(text, url, alreadyEscaped = false) {
  const content = alreadyEscaped ? text : escape(text);
  const safeUrl = String(url).replace(/[)\\]/g, '\\$&');
  return `[${content}](${safeUrl})`;
}

/**
 * Formats strikethrough text in MarkdownV2: ~text~
 */
function strike(text, alreadyEscaped = false) {
  const content = alreadyEscaped ? text : escape(text);
  return `~${content}~`;
}

/**
 * Formats spoiler text in MarkdownV2: ||text||
 */
function spoiler(text, alreadyEscaped = false) {
  const content = alreadyEscaped ? text : escape(text);
  return `||${content}||`;
}

const TelegramMarkdown = {
  escape,
  escapeCode,
  bold,
  italic,
  code,
  pre,
  link,
  strike,
  spoiler,
};

module.exports = {
  TelegramMarkdown,
  escape,
  escapeCode,
  bold,
  italic,
  code,
  pre,
  link,
  strike,
  spoiler,
};
