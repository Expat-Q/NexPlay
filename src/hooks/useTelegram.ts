import { useTelegramSDK } from '@/providers/TelegramSDKProvider';

export const useTelegram = () => {
  return useTelegramSDK();
};

export default useTelegram;
