export type NftTelemetryEventType =
  | 'NFT_METADATA_SUCCESS'
  | 'NFT_METADATA_FAILURE'
  | 'NFT_IMAGE_SUCCESS'
  | 'NFT_IMAGE_FAILURE'
  | 'NFT_GATEWAY_SUCCESS'
  | 'NFT_GATEWAY_FAILURE'
  | 'NFT_IMAGE_INVALID_CONTENT_TYPE'
  | 'NFT_IMAGE_TIMEOUT'
  | 'NFT_IMAGE_PLACEHOLDER'
  | 'NFT_SCAM_FILTERED'
  | 'NFT_SUSPICIOUS_FILTERED'
  | 'NFT_AVATAR_ELIGIBLE'
  | 'NFT_AVATAR_INELIGIBLE';

export interface NftMetricsReport {
  totalImageResolutionAttempts: number;
  successfulImageResolutions: number;
  failedImageResolutions: number;
  placeholderFallbacks: number;
  gatewaySuccesses: number;
  gatewayFailures: number;
  metadataSuccesses: number;
  metadataFailures: number;
  scamFilteredCount: number;
  suspiciousFilteredCount: number;
  avatarEligibleCount: number;
  avatarIneligibleCount: number;
  imageFailureRatePercent: number;
  avatarSuccessRatePercent: number;
  eventsCount: Record<NftTelemetryEventType, number>;
}

class NftTelemetryEngine {
  private eventsCount: Record<NftTelemetryEventType, number> = {
    NFT_METADATA_SUCCESS: 0,
    NFT_METADATA_FAILURE: 0,
    NFT_IMAGE_SUCCESS: 0,
    NFT_IMAGE_FAILURE: 0,
    NFT_GATEWAY_SUCCESS: 0,
    NFT_GATEWAY_FAILURE: 0,
    NFT_IMAGE_INVALID_CONTENT_TYPE: 0,
    NFT_IMAGE_TIMEOUT: 0,
    NFT_IMAGE_PLACEHOLDER: 0,
    NFT_SCAM_FILTERED: 0,
    NFT_SUSPICIOUS_FILTERED: 0,
    NFT_AVATAR_ELIGIBLE: 0,
    NFT_AVATAR_INELIGIBLE: 0
  };

  public recordEvent(event: NftTelemetryEventType): void {
    if (this.eventsCount[event] !== undefined) {
      this.eventsCount[event]++;
    }
  }

  public getMetrics(): NftMetricsReport {
    const totalImageAttempts =
      this.eventsCount.NFT_IMAGE_SUCCESS + this.eventsCount.NFT_IMAGE_FAILURE;

    const failedImageResolutions = this.eventsCount.NFT_IMAGE_FAILURE;
    const successfulImageResolutions = this.eventsCount.NFT_IMAGE_SUCCESS;

    const totalAvatarAttempts =
      this.eventsCount.NFT_AVATAR_ELIGIBLE + this.eventsCount.NFT_AVATAR_INELIGIBLE;

    const imageFailureRatePercent =
      totalImageAttempts > 0
        ? Number(((failedImageResolutions / totalImageAttempts) * 100).toFixed(4))
        : 0;

    const avatarSuccessRatePercent =
      totalAvatarAttempts > 0
        ? Number(((this.eventsCount.NFT_AVATAR_ELIGIBLE / totalAvatarAttempts) * 100).toFixed(2))
        : 0;

    return {
      totalImageResolutionAttempts: totalImageAttempts,
      successfulImageResolutions,
      failedImageResolutions,
      placeholderFallbacks: this.eventsCount.NFT_IMAGE_PLACEHOLDER,
      gatewaySuccesses: this.eventsCount.NFT_GATEWAY_SUCCESS,
      gatewayFailures: this.eventsCount.NFT_GATEWAY_FAILURE,
      metadataSuccesses: this.eventsCount.NFT_METADATA_SUCCESS,
      metadataFailures: this.eventsCount.NFT_METADATA_FAILURE,
      scamFilteredCount: this.eventsCount.NFT_SCAM_FILTERED,
      suspiciousFilteredCount: this.eventsCount.NFT_SUSPICIOUS_FILTERED,
      avatarEligibleCount: this.eventsCount.NFT_AVATAR_ELIGIBLE,
      avatarIneligibleCount: this.eventsCount.NFT_AVATAR_INELIGIBLE,
      imageFailureRatePercent,
      avatarSuccessRatePercent,
      eventsCount: { ...this.eventsCount }
    };
  }

  public resetMetrics(): void {
    for (const key of Object.keys(this.eventsCount)) {
      this.eventsCount[key as NftTelemetryEventType] = 0;
    }
  }
}

export const nftTelemetry = new NftTelemetryEngine();
