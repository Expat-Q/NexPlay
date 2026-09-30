const {
  SemanticIntents,
  DiscordButtonStyles,
  Limits,
} = require('../../../application/designSystem');

/**
 * Defensive string truncator
 */
function truncate(str, maxLen) {
  if (!str || typeof str !== 'string') return str || '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen);
}

/**
 * Maps semantic intent to Discord Button Style
 */
function resolveButtonStyle(intent = 'primary', url = null) {
  if (url) return DiscordButtonStyles.LINK; // Style 5 for URLs

  switch (intent.toLowerCase()) {
    case SemanticIntents.PRIMARY:
    case 'primary':
      return DiscordButtonStyles.PRIMARY;
    case SemanticIntents.SECONDARY:
    case 'secondary':
    case 'neutral':
      return DiscordButtonStyles.SECONDARY;
    case SemanticIntents.SUCCESS:
    case 'success':
      return DiscordButtonStyles.SUCCESS;
    case SemanticIntents.DANGER:
    case 'danger':
    case 'error':
      return DiscordButtonStyles.DANGER;
    case SemanticIntents.LINK:
    case 'link':
      return DiscordButtonStyles.LINK;
    default:
      return DiscordButtonStyles.PRIMARY;
  }
}

/**
 * Creates a Discord Button Component (Type 2)
 *
 * @param {Object} params
 * @param {string} params.label
 * @param {string} [params.intent='primary'] - 'primary' | 'secondary' | 'success' | 'danger' | 'link'
 * @param {string} [params.customId] - Deterministic action ID (required if not a link)
 * @param {string} [params.url] - Target URL (required if link)
 * @param {string|Object} [params.emoji] - Optional emoji string or object { name, id }
 * @param {boolean} [params.disabled=false]
 * @returns {Object} Discord Button component structure
 */
function createButton({
  label,
  intent = 'primary',
  customId = null,
  url = null,
  emoji = null,
  disabled = false,
}) {
  const isLink = Boolean(url);
  const style = resolveButtonStyle(intent, url);

  const button = {
    type: 2, // BUTTON
    style,
    label: truncate(label, Limits.DISCORD.BUTTON_LABEL_MAX),
    disabled: Boolean(disabled),
  };

  if (isLink) {
    button.url = url;
  } else {
    button.custom_id = truncate(customId || 'btn_action', Limits.DISCORD.CUSTOM_ID_MAX);
  }

  if (emoji) {
    if (typeof emoji === 'string') {
      button.emoji = { name: emoji };
    } else if (typeof emoji === 'object' && emoji.name) {
      button.emoji = emoji;
    }
  }

  return button;
}

/**
 * Creates a Discord String Select Menu Component (Type 3)
 *
 * @param {Object} params
 * @param {string} params.customId
 * @param {string} [params.placeholder]
 * @param {Array<{label: string, value: string, description?: string, emoji?: string|Object, default?: boolean}>} params.options
 * @param {number} [params.minValues=1]
 * @param {number} [params.maxValues=1]
 * @param {boolean} [params.disabled=false]
 * @returns {Object} Discord Select Menu component structure
 */
function createSelectMenu({
  customId,
  placeholder = 'Select an option...',
  options = [],
  minValues = 1,
  maxValues = 1,
  disabled = false,
}) {
  const boundedOptions = (Array.isArray(options) ? options : [])
    .slice(0, Limits.DISCORD.SELECT_OPTIONS_MAX)
    .map((opt) => {
      const optionObj = {
        label: truncate(opt.label || opt.value || 'Option', 100),
        value: truncate(opt.value || opt.label || 'val', 100),
      };

      if (opt.description) {
        optionObj.description = truncate(opt.description, 100);
      }

      if (opt.emoji) {
        optionObj.emoji = typeof opt.emoji === 'string' ? { name: opt.emoji } : opt.emoji;
      }

      if (opt.default) {
        optionObj.default = true;
      }

      return optionObj;
    });

  return {
    type: 3, // STRING_SELECT
    custom_id: truncate(customId || 'select_action', Limits.DISCORD.CUSTOM_ID_MAX),
    placeholder: truncate(placeholder, Limits.DISCORD.SELECT_PLACEHOLDER_MAX),
    min_values: Math.max(1, Math.min(minValues, boundedOptions.length || 1)),
    max_values: Math.max(1, Math.min(maxValues, boundedOptions.length || 1)),
    disabled: Boolean(disabled),
    options: boundedOptions,
  };
}

/**
 * Creates an Action Row Container (Type 1)
 *
 * @param {Array<Object>} components - Buttons or Select Menus
 * @returns {Object} Discord Action Row structure
 */
function createActionRow(components = []) {
  const list = Array.isArray(components) ? components : [components];
  return {
    type: 1, // ACTION_ROW
    components: list.slice(0, Limits.DISCORD.BUTTONS_PER_ROW_MAX),
  };
}

/**
 * Creates a Discord User Select Menu Component (Type 5)
 *
 * @param {Object} params
 * @param {string} params.customId
 * @param {string} [params.placeholder]
 * @param {number} [params.minValues=1]
 * @param {number} [params.maxValues=1]
 * @param {boolean} [params.disabled=false]
 * @returns {Object} Discord User Select Menu component structure
 */
function createUserSelectMenu({
  customId,
  placeholder = 'Select a player...',
  minValues = 1,
  maxValues = 1,
  disabled = false,
}) {
  return {
    type: 5, // USER_SELECT
    custom_id: truncate(customId || 'select_user', Limits.DISCORD.CUSTOM_ID_MAX),
    placeholder: truncate(placeholder, Limits.DISCORD.SELECT_PLACEHOLDER_MAX),
    min_values: Math.max(1, minValues),
    max_values: Math.max(1, maxValues),
    disabled: Boolean(disabled),
  };
}

/**
 * Splits an array of buttons into valid Action Rows (max 5 buttons per row, max 5 rows)
 *
 * @param {Array<Object>} buttons
 * @param {number} [maxPerRow=5]
 * @returns {Array<Object>} Array of Action Rows
 */
function chunkButtonsIntoRows(buttons = [], maxPerRow = 5) {
  if (!Array.isArray(buttons) || buttons.length === 0) return [];
  const chunkSize = Math.min(Math.max(1, maxPerRow), Limits.DISCORD.BUTTONS_PER_ROW_MAX);
  const rows = [];

  for (let i = 0; i < buttons.length && rows.length < Limits.DISCORD.ACTION_ROWS_MAX; i += chunkSize) {
    const chunk = buttons.slice(i, i + chunkSize);
    rows.push(createActionRow(chunk));
  }

  return rows;
}

/**
 * Creates a Discord Role Select Menu Component (Type 6)
 *
 * @param {Object} params
 * @param {string} params.customId
 * @param {string} [params.placeholder]
 * @param {number} [params.minValues=1]
 * @param {number} [params.maxValues=1]
 * @param {boolean} [params.disabled=false]
 * @returns {Object} Discord Role Select Menu component structure
 */
function createRoleSelectMenu({
  customId,
  placeholder = 'Select a server role...',
  minValues = 1,
  maxValues = 1,
  disabled = false,
}) {
  return {
    type: 6, // ROLE_SELECT
    custom_id: truncate(customId || 'select_role', Limits.DISCORD.CUSTOM_ID_MAX),
    placeholder: truncate(placeholder, Limits.DISCORD.SELECT_PLACEHOLDER_MAX),
    min_values: Math.max(1, minValues),
    max_values: Math.max(1, maxValues),
    disabled: Boolean(disabled),
  };
}

/**
 * Creates a Discord Channel Select Menu Component (Type 8)
 *
 * @param {Object} params
 * @param {string} params.customId
 * @param {string} [params.placeholder]
 * @param {Array<number>} [params.channelTypes=[0]] - 0 = GuildText, 2 = GuildVoice, 4 = GuildCategory, 5 = GuildAnnouncement
 * @param {number} [params.minValues=1]
 * @param {number} [params.maxValues=1]
 * @param {boolean} [params.disabled=false]
 * @returns {Object} Discord Channel Select Menu component structure
 */
function createChannelSelectMenu({
  customId,
  placeholder = 'Select a server channel...',
  channelTypes = [0, 5],
  minValues = 1,
  maxValues = 1,
  disabled = false,
}) {
  return {
    type: 8, // CHANNEL_SELECT
    custom_id: truncate(customId || 'select_channel', Limits.DISCORD.CUSTOM_ID_MAX),
    placeholder: truncate(placeholder, Limits.DISCORD.SELECT_PLACEHOLDER_MAX),
    channel_types: channelTypes,
    min_values: Math.max(1, minValues),
    max_values: Math.max(1, maxValues),
    disabled: Boolean(disabled),
  };
}

module.exports = {
  createButton,
  createSelectMenu,
  createUserSelectMenu,
  createRoleSelectMenu,
  createChannelSelectMenu,
  createActionRow,
  chunkButtonsIntoRows,
  resolveButtonStyle,
};
