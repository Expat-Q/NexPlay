const AnalyticsService = require('./AnalyticsService');
const {
  AnalyticsEventNames,
  VALID_PLATFORMS,
  VALID_FEATURES,
  normalizeEventEnvelope,
} = require('./AnalyticsEvents');

module.exports = {
  AnalyticsService,
  AnalyticsEventNames,
  VALID_PLATFORMS,
  VALID_FEATURES,
  normalizeEventEnvelope,
};
