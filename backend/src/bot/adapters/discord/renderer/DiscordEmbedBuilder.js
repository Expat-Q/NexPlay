const {
  BrandColors,
  SemanticColors,
  Icons,
  BrandConfig,
  Limits,
} = require('../../../application/designSystem');

/**
 * Defensive string truncator respecting maximum bounds
 */
function truncate(str, maxLen) {
  if (!str || typeof str !== 'string') return str || '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

/**
 * Discord Embed Builder for Bot V2
 * Produces valid Discord API embed structures conforming to Discord payload limits.
 */
class DiscordEmbedBuilder {
  /**
   * @param {Object} options
   * @param {string} [options.title]
   * @param {string} [options.description]
   * @param {number} [options.color]
   * @param {Array<{name: string, value: string, inline?: boolean}>} [options.fields=[]]
   * @param {string} [options.thumbnailUrl]
   * @param {string} [options.imageUrl]
   * @param {string} [options.footerText]
   * @param {string} [options.footerIconUrl]
   * @param {Date|boolean} [options.timestamp=false]
   * @param {string} [options.authorName]
   * @param {string} [options.authorIconUrl]
   */
  constructor({
    title = '',
    description = '',
    color = SemanticColors.PRIMARY,
    fields = [],
    thumbnailUrl = null,
    imageUrl = null,
    footerText = BrandConfig.FOOTER_DEFAULT,
    footerIconUrl = BrandConfig.LOGO_URL,
    timestamp = false,
    authorName = null,
    authorIconUrl = null,
  } = {}) {
    this.title = truncate(title, Limits.DISCORD.EMBED_TITLE_MAX);
    this.description = truncate(description, Limits.DISCORD.EMBED_DESCRIPTION_MAX);
    this.color = typeof color === 'number' ? color : SemanticColors.PRIMARY;
    this.fields = [];
    this.thumbnailUrl = thumbnailUrl;
    this.imageUrl = imageUrl;
    this.footerText = truncate(footerText, Limits.DISCORD.EMBED_FOOTER_TEXT_MAX);
    this.footerIconUrl = footerIconUrl;
    this.timestamp = timestamp;
    this.authorName = truncate(authorName, Limits.DISCORD.EMBED_AUTHOR_NAME_MAX);
    this.authorIconUrl = authorIconUrl;

    if (Array.isArray(fields)) {
      for (const field of fields.slice(0, Limits.DISCORD.EMBED_FIELDS_MAX)) {
        if (field && (field.name || field.value)) {
          this.addField(field.name || '\u200B', field.value || '\u200B', field.inline);
        }
      }
    }
  }

  setTitle(title) {
    this.title = truncate(title, Limits.DISCORD.EMBED_TITLE_MAX);
    return this;
  }

  setDescription(description) {
    this.description = truncate(description, Limits.DISCORD.EMBED_DESCRIPTION_MAX);
    return this;
  }

  setColor(color) {
    this.color = typeof color === 'number' ? color : SemanticColors.PRIMARY;
    return this;
  }

  addField(name, value, inline = false) {
    if (this.fields.length >= Limits.DISCORD.EMBED_FIELDS_MAX) return this;
    this.fields.push({
      name: truncate(String(name || '\u200B'), Limits.DISCORD.EMBED_FIELD_NAME_MAX),
      value: truncate(String(value || '\u200B'), Limits.DISCORD.EMBED_FIELD_VALUE_MAX),
      inline: Boolean(inline),
    });
    return this;
  }

  setThumbnail(url) {
    this.thumbnailUrl = url;
    return this;
  }

  setImage(url) {
    this.imageUrl = url;
    return this;
  }

  setFooter(text, iconUrl = BrandConfig.LOGO_URL) {
    this.footerText = truncate(text, Limits.DISCORD.EMBED_FOOTER_TEXT_MAX);
    this.footerIconUrl = iconUrl;
    return this;
  }

  setTimestamp(date = new Date()) {
    this.timestamp = date instanceof Date ? date.toISOString() : (date === true ? new Date().toISOString() : date);
    return this;
  }

  toJSON() {
    const embed = {
      color: this.color,
    };

    if (this.title) embed.title = this.title;
    if (this.description) embed.description = this.description;
    if (this.fields.length > 0) embed.fields = this.fields;
    if (this.thumbnailUrl) embed.thumbnail = { url: this.thumbnailUrl };
    if (this.imageUrl) embed.image = { url: this.imageUrl };

    if (this.footerText) {
      embed.footer = {
        text: this.footerText,
        ...(this.footerIconUrl ? { icon_url: this.footerIconUrl } : {}),
      };
    }

    if (this.authorName) {
      embed.author = {
        name: this.authorName,
        ...(this.authorIconUrl ? { icon_url: this.authorIconUrl } : {}),
      };
    }

    if (this.timestamp) {
      embed.timestamp = typeof this.timestamp === 'string' ? this.timestamp : new Date().toISOString();
    }

    return embed;
  }
}

/**
 * Embed Factory Helpers
 */
function createEmbed(options = {}) {
  return new DiscordEmbedBuilder(options).toJSON();
}

function createSuccessEmbed(title, description, options = {}) {
  const opts = typeof title === 'object' && title !== null ? title : { title, description, ...options };
  const rawTitle = opts.title || '';
  return new DiscordEmbedBuilder({
    ...opts,
    title: rawTitle.startsWith(Icons.SUCCESS) ? rawTitle : `${Icons.SUCCESS} ${rawTitle}`,
    color: SemanticColors.SUCCESS,
  }).toJSON();
}

function createWarningEmbed(title, description, options = {}) {
  const opts = typeof title === 'object' && title !== null ? title : { title, description, ...options };
  const rawTitle = opts.title || '';
  return new DiscordEmbedBuilder({
    ...opts,
    title: rawTitle.startsWith(Icons.WARNING) ? rawTitle : `${Icons.WARNING} ${rawTitle}`,
    color: SemanticColors.WARNING,
  }).toJSON();
}

function createErrorEmbed(title, description, options = {}) {
  const opts = typeof title === 'object' && title !== null ? title : { title, description, ...options };
  const rawTitle = opts.title || '';
  return new DiscordEmbedBuilder({
    ...opts,
    title: rawTitle.startsWith(Icons.ERROR) ? rawTitle : `${Icons.ERROR} ${rawTitle}`,
    color: SemanticColors.DANGER,
  }).toJSON();
}

function createInfoEmbed(title, description, options = {}) {
  const opts = typeof title === 'object' && title !== null ? title : { title, description, ...options };
  const rawTitle = opts.title || '';
  return new DiscordEmbedBuilder({
    ...opts,
    title: rawTitle.startsWith(Icons.INFO) ? rawTitle : `${Icons.INFO} ${rawTitle}`,
    color: SemanticColors.INFO,
  }).toJSON();
}

function createNeutralEmbed(title, description, options = {}) {
  const opts = typeof title === 'object' && title !== null ? title : { title, description, ...options };
  return new DiscordEmbedBuilder({
    ...opts,
    color: SemanticColors.NEUTRAL,
  }).toJSON();
}

/**
 * Monospace Table Helper (Algo Leagues / Arena Card style with mobile-safe bounds)
 */
function formatMonospaceTable(headers, rows) {
  if (!Array.isArray(headers) || !Array.isArray(rows) || rows.length === 0) return '';
  const cleanRows = rows.map((r) =>
    r.map((c, i) => {
      const s = String(c || '');
      if (headers[i] && (headers[i].toLowerCase().includes('gladiator') || headers[i].toLowerCase().includes('player')) && s.length > 11) {
        return s.slice(0, 10) + '…';
      }
      return s;
    })
  );

  const colWidths = headers.map((h, i) => {
    return Math.max(h.length, ...cleanRows.map((r) => String(r[i] || '').length));
  });

  const headerLine = headers.map((h, i) => h.padEnd(colWidths[i])).join('  ');
  const dividerLine = colWidths.map((w) => '-'.repeat(w)).join('  ');
  const rowLines = cleanRows.map((r) => r.map((c, i) => String(c || '').padEnd(colWidths[i])).join('  '));

  return '```\n' + [headerLine, dividerLine, ...rowLines].join('\n') + '\n```';
}

module.exports = {
  DiscordEmbedBuilder,
  createEmbed,
  createSuccessEmbed,
  createWarningEmbed,
  createErrorEmbed,
  createInfoEmbed,
  createNeutralEmbed,
  formatMonospaceTable,
  truncate,
};
