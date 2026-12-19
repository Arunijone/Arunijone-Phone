import {NativeModules, NativeEventEmitter, Platform} from 'react-native';
import {
  AudioRoute,
  AudioState,
  BlockedNumber,
  CallRecordingItem,
  CallUi,
  ContactAccount,
  ContactDetail,
  ContactSummary,
  MessagingAppInfo,
  RecentCall,
  SimAccount,
  SpamClassificationInfo,
  SpamConfigInfo,
} from '../types';

const {
  DialerRoleModule,
  ContactsModule,
  CallLogModule,
  BlockedNumbersModule,
  CallModule,
  SystemUtilsModule,
  SpamModule,
} = NativeModules;

export const callEventEmitter = CallModule
  ? new NativeEventEmitter(CallModule)
  : null;

export const DialerBridge = {
  async isDefaultDialer(): Promise<boolean> {
    if (Platform.OS !== 'android' || !DialerRoleModule) {
      return false;
    }
    return Boolean(await DialerRoleModule.isDefaultDialer());
  },
  async requestDefaultDialer(): Promise<boolean> {
    if (Platform.OS !== 'android' || !DialerRoleModule) {
      return false;
    }
    return Boolean(await DialerRoleModule.requestDefaultDialer());
  },
  async isCallScreeningApp(): Promise<boolean> {
    if (Platform.OS !== 'android' || !DialerRoleModule?.isCallScreeningApp) {
      return false;
    }
    return Boolean(await DialerRoleModule.isCallScreeningApp());
  },
  async requestCallScreeningRole(): Promise<boolean> {
    if (Platform.OS !== 'android' || !DialerRoleModule?.requestCallScreeningRole) {
      return false;
    }
    return Boolean(await DialerRoleModule.requestCallScreeningRole());
  },
  async getDynamicColors(
    isDark: boolean,
  ): Promise<Record<string, string> | null> {
    if (Platform.OS !== 'android' || !DialerRoleModule?.getDynamicColors) {
      return null;
    }
    try {
      return await DialerRoleModule.getDynamicColors(isDark);
    } catch {
      return null;
    }
  },
};

export const ContactsBridge = {
  async getContacts(
    sortOrder: string,
    nameFormat: string,
    preferNicknames: boolean,
    hiddenAccounts: string[],
  ): Promise<ContactSummary[]> {
    if (!ContactsModule) {
      return [];
    }
    return (
      (await ContactsModule.getContacts(
        sortOrder,
        nameFormat,
        preferNicknames,
        hiddenAccounts,
      )) || []
    );
  },
  async getContactDetail(id: string): Promise<ContactDetail | null> {
    if (!ContactsModule) {
      return null;
    }
    return await ContactsModule.getContactDetail(id);
  },
  async lookupNumber(number: string): Promise<{
    contactId: string;
    name: string;
    photoUri: string | null;
    label: string | null;
  } | null> {
    if (!ContactsModule) {
      return null;
    }
    return await ContactsModule.lookupNumber(number);
  },
  async toggleStarred(contactId: string, starred: boolean): Promise<boolean> {
    if (!ContactsModule) {
      return false;
    }
    return Boolean(await ContactsModule.toggleStarred(contactId, starred));
  },
  async deleteContact(contactId: string): Promise<boolean> {
    if (!ContactsModule) {
      return false;
    }
    return Boolean(await ContactsModule.deleteContact(contactId));
  },
  async saveContact(
    contact: Partial<ContactDetail> & {id?: string},
  ): Promise<string | null> {
    if (!ContactsModule) {
      return null;
    }
    return await ContactsModule.saveContact(contact);
  },
  async getAccounts(): Promise<ContactAccount[]> {
    if (!ContactsModule) {
      return [];
    }
    return (await ContactsModule.getAccounts()) || [];
  },
  async shareContactVcf(contactId: string): Promise<boolean> {
    if (!ContactsModule) {
      return false;
    }
    return Boolean(await ContactsModule.shareContactVcf(contactId));
  },
  async exportContactsVcf(): Promise<number> {
    if (!ContactsModule) {
      return 0;
    }
    return Number(await ContactsModule.exportContactsVcf());
  },
  async importContactsVcf(): Promise<number> {
    if (!ContactsModule) {
      return 0;
    }
    return Number(await ContactsModule.importContactsVcf());
  },
  async pickContactPhoto(): Promise<{uri: string; base64: string} | null> {
    if (!ContactsModule?.pickContactPhoto) {
      return null;
    }
    return await ContactsModule.pickContactPhoto();
  },
  async pickRingtone(currentUri: string | null): Promise<string | null> {
    if (!ContactsModule) {
      return currentUri;
    }
    return await ContactsModule.pickRingtone(currentUri);
  },
  async setSendToVoicemail(
    contactId: string,
    enabled: boolean,
  ): Promise<boolean> {
    if (!ContactsModule) {
      return false;
    }
    return Boolean(
      await ContactsModule.setSendToVoicemail(contactId, enabled),
    );
  },
  async pickBackupFolder(): Promise<{uri: string; name: string} | null> {
    if (!ContactsModule) {
      return null;
    }
    return await ContactsModule.pickBackupFolder();
  },
  async runBackupNow(
    folderUri: string,
    keep: number,
  ): Promise<{count: number; file: string | null; error: string | null}> {
    if (!ContactsModule) {
      return {count: 0, file: null, error: 'native_unavailable'};
    }
    return await ContactsModule.runBackupNow(folderUri, keep);
  },
};

export const CallLogBridge = {
  async getRecents(missedOnly: boolean): Promise<RecentCall[]> {
    if (!CallLogModule) {
      return [];
    }
    return (await CallLogModule.getRecents(missedOnly)) || [];
  },
  async getHistoryForNumbers(numbers: string[]): Promise<RecentCall[]> {
    if (!CallLogModule) {
      return [];
    }
    return (await CallLogModule.getHistoryForNumbers(numbers)) || [];
  },
  async deleteCallLogIds(ids: string[]): Promise<boolean> {
    if (!CallLogModule) {
      return false;
    }
    return Boolean(await CallLogModule.deleteCallLogIds(ids));
  },
  async clearCallLog(): Promise<boolean> {
    if (!CallLogModule) {
      return false;
    }
    return Boolean(await CallLogModule.clearCallLog());
  },
  async getLastOutgoingNumber(): Promise<string> {
    if (!CallLogModule) {
      return '';
    }
    return (await CallLogModule.getLastOutgoingNumber()) || '';
  },
  clearMissedCallNotifications(): void {
    CallLogModule?.clearMissedCallNotifications?.();
  },
};

export const BlockedBridge = {
  async canBlock(): Promise<boolean> {
    if (!BlockedNumbersModule) {
      return false;
    }
    return Boolean(await BlockedNumbersModule.canBlock());
  },
  async getBlockedNumbers(): Promise<BlockedNumber[]> {
    if (!BlockedNumbersModule) {
      return [];
    }
    return (await BlockedNumbersModule.getBlockedNumbers()) || [];
  },
  async blockNumber(number: string): Promise<boolean> {
    if (!BlockedNumbersModule) {
      return false;
    }
    return Boolean(await BlockedNumbersModule.blockNumber(number));
  },
  async unblockNumber(number: string): Promise<boolean> {
    if (!BlockedNumbersModule) {
      return false;
    }
    return Boolean(await BlockedNumbersModule.unblockNumber(number));
  },
};

export const CallBridge = {
  async placeCall(
    number: string,
    phoneAccountId?: string | null,
  ): Promise<boolean> {
    if (!CallModule) {
      return false;
    }
    return Boolean(await CallModule.placeCall(number, phoneAccountId ?? null));
  },
  async callVoicemail(): Promise<boolean> {
    if (!CallModule) {
      return false;
    }
    return Boolean(await CallModule.callVoicemail());
  },
  async getSimAccounts(): Promise<SimAccount[]> {
    if (!CallModule) {
      return [];
    }
    return (await CallModule.getSimAccounts()) || [];
  },
  async getCalls(): Promise<CallUi[]> {
    if (!CallModule) {
      return [];
    }
    return (await CallModule.getCalls()) || [];
  },
  async getAudioState(): Promise<AudioState> {
    if (!CallModule) {
      return {isMuted: false, route: 'earpiece', supportedRoutes: ['earpiece', 'speaker']};
    }
    return await CallModule.getAudioState();
  },
  answerCall(callId: string): void {
    CallModule?.answerCall?.(callId);
  },
  rejectCall(callId: string, message?: string | null): void {
    CallModule?.rejectCall?.(callId, message ?? null);
  },
  endCall(callId: string): void {
    CallModule?.endCall?.(callId);
  },
  holdCall(callId: string, hold: boolean): void {
    CallModule?.holdCall?.(callId, hold);
  },
  swapCalls(): void {
    CallModule?.swapCalls?.();
  },
  mergeCalls(): void {
    CallModule?.mergeCalls?.();
  },
  setMuted(muted: boolean): void {
    CallModule?.setMuted?.(muted);
  },
  setAudioRoute(route: AudioRoute): void {
    CallModule?.setAudioRoute?.(route);
  },
  playDtmf(callId: string, digit: string): void {
    CallModule?.playDtmf?.(callId, digit);
  },
  stopDtmf(callId: string): void {
    CallModule?.stopDtmf?.(callId);
  },
  async startRecording(number: string, name: string): Promise<boolean> {
    if (!CallModule?.startRecording) {
      return false;
    }
    return Boolean(await CallModule.startRecording(number, name));
  },
  async stopRecording(): Promise<CallRecordingItem | null> {
    if (!CallModule?.stopRecording) {
      return null;
    }
    return await CallModule.stopRecording();
  },
  async isRecording(): Promise<boolean> {
    if (!CallModule?.isRecording) {
      return false;
    }
    return Boolean(await CallModule.isRecording());
  },
  async getRecordings(): Promise<CallRecordingItem[]> {
    if (!CallModule?.getRecordings) {
      return [];
    }
    return (await CallModule.getRecordings()) || [];
  },
  async deleteRecording(id: string): Promise<boolean> {
    if (!CallModule?.deleteRecording) {
      return false;
    }
    return Boolean(await CallModule.deleteRecording(id));
  },
  async deleteAllRecordings(): Promise<boolean> {
    if (!CallModule?.deleteAllRecordings) {
      return false;
    }
    return Boolean(await CallModule.deleteAllRecordings());
  },
  async playRecording(filePath: string): Promise<boolean> {
    if (!CallModule?.playRecording) {
      return false;
    }
    return Boolean(await CallModule.playRecording(filePath));
  },
  async pausePlayback(): Promise<boolean> {
    if (!CallModule?.pausePlayback) {
      return false;
    }
    return Boolean(await CallModule.pausePlayback());
  },
  async resumePlayback(): Promise<boolean> {
    if (!CallModule?.resumePlayback) {
      return false;
    }
    return Boolean(await CallModule.resumePlayback());
  },
  async seekPlayback(positionMs: number): Promise<boolean> {
    if (!CallModule?.seekPlayback) {
      return false;
    }
    return Boolean(await CallModule.seekPlayback(Math.max(0, Math.round(positionMs))));
  },
  async getPlaybackStatus(): Promise<{
    isPlaying: boolean;
    active: boolean;
    completed: boolean;
    positionMs: number;
    durationMs: number;
  }> {
    if (!CallModule?.getPlaybackStatus) {
      return {
        isPlaying: false,
        active: false,
        completed: false,
        positionMs: 0,
        durationMs: 0,
      };
    }
    return await CallModule.getPlaybackStatus();
  },
  stopPlayback(): void {
    CallModule?.stopPlayback?.();
  },
  async saveTranscript(id: string, transcript: string): Promise<boolean> {
    if (!CallModule?.saveTranscript) {
      return false;
    }
    return Boolean(await CallModule.saveTranscript(id, transcript));
  },
  async shareRecording(filePath: string): Promise<boolean> {
    if (!CallModule?.shareRecording) {
      return false;
    }
    return Boolean(await CallModule.shareRecording(filePath));
  },
};

export const SystemBridge = {
  playDialpadTone(digit: string): void {
    SystemUtilsModule?.playDialpadTone?.(digit);
  },
  performHapticTap(): void {
    SystemUtilsModule?.performHapticTap?.();
  },
  openSms(number: string, body?: string): void {
    SystemUtilsModule?.openSms?.(number, body ?? null);
  },
  openEmail(email: string): void {
    SystemUtilsModule?.openEmail?.(email);
  },
  openUrl(url: string): void {
    SystemUtilsModule?.openUrl?.(url);
  },
  openAppSettings(): void {
    SystemUtilsModule?.openAppSettings?.();
  },
  openVoicemailSettings(): void {
    SystemUtilsModule?.openVoicemailSettings?.();
  },
  openCallingAccountsSettings(): void {
    SystemUtilsModule?.openCallingAccountsSettings?.();
  },
  async getInstalledMessagingApps(): Promise<MessagingAppInfo[]> {
    if (!SystemUtilsModule) {
      return [];
    }
    return (await SystemUtilsModule.getInstalledMessagingApps()) || [];
  },
  openMessagingApp(packageName: string, number: string): void {
    SystemUtilsModule?.openMessagingApp?.(packageName, number);
  },
  async startMeetCall(
    packageName: string,
    target: string,
    isVideo: boolean,
  ): Promise<{status: string; message: string}> {
    if (!SystemUtilsModule?.startMeetCall) {
      return {status: 'failed', message: 'Google Meet bridge unavailable'};
    }
    return await SystemUtilsModule.startMeetCall(packageName, target, isVideo);
  },
  async openWhatsAppAction(
    packageName: string,
    number: string,
    action: 'message' | 'video' | 'voice',
  ): Promise<{status: string; message: string}> {
    if (!SystemUtilsModule?.openWhatsAppAction) {
      return {status: 'failed', message: 'WhatsApp bridge unavailable'};
    }
    return await SystemUtilsModule.openWhatsAppAction(packageName, number, action);
  },
  async getAppVersion(): Promise<string> {
    if (!SystemUtilsModule) {
      return '1.0.0';
    }
    return (await SystemUtilsModule.getAppVersion()) || '1.0.0';
  },
  async hasClipboardPhoneNumber(): Promise<boolean> {
    if (!SystemUtilsModule) {
      return false;
    }
    return Boolean(await SystemUtilsModule.hasClipboardPhoneNumber());
  },
  async getClipboardText(): Promise<string> {
    if (!SystemUtilsModule) {
      return '';
    }
    return (await SystemUtilsModule.getClipboardText()) || '';
  },
  async startVoiceSearch(): Promise<string> {
    if (!SystemUtilsModule?.startVoiceSearch) {
      return '';
    }
    return (await SystemUtilsModule.startVoiceSearch()) || '';
  },
  startVideoCall(number: string): void {
    SystemUtilsModule?.startVideoCall?.(number);
  },
  async getAdvancedCallSettings(): Promise<{
    flipToSilence: boolean;
    callerIdAnnouncement: 'never' | 'headset' | 'always';
  }> {
    if (!SystemUtilsModule?.getAdvancedCallSettings) {
      return {flipToSilence: false, callerIdAnnouncement: 'never'};
    }
    return await SystemUtilsModule.getAdvancedCallSettings();
  },
  async setAdvancedCallSettings(patch: {
    flipToSilence?: boolean;
    callerIdAnnouncement?: 'never' | 'headset' | 'always';
  }): Promise<boolean> {
    if (!SystemUtilsModule?.setAdvancedCallSettings) {
      return false;
    }
    return Boolean(await SystemUtilsModule.setAdvancedCallSettings(patch));
  },
};

export const SpamBridge = {
  async classifyNumbers(
    numbers: string[],
  ): Promise<Record<string, SpamClassificationInfo>> {
    if (Platform.OS !== 'android' || !SpamModule?.classifyNumbers || numbers.length === 0) {
      return {};
    }
    return (await SpamModule.classifyNumbers(numbers)) || {};
  },
  async markAsSafe(number: string, safe = true): Promise<boolean> {
    if (Platform.OS !== 'android' || !SpamModule?.markAsSafe) {
      return false;
    }
    return Boolean(await SpamModule.markAsSafe(number, safe));
  },
  async reportSpam(
    number: string,
    category = 'spam',
  ): Promise<{ok: boolean; duplicate: boolean; e164: string}> {
    if (Platform.OS !== 'android' || !SpamModule?.reportSpam) {
      return {ok: false, duplicate: false, e164: ''};
    }
    return await SpamModule.reportSpam(number, category);
  },
  async getSpamConfig(): Promise<SpamConfigInfo | null> {
    if (Platform.OS !== 'android' || !SpamModule?.getSpamConfig) {
      return null;
    }
    return await SpamModule.getSpamConfig();
  },
  async setSpamConfig(patch: Partial<SpamConfigInfo>): Promise<boolean> {
    if (Platform.OS !== 'android' || !SpamModule?.setSpamConfig) {
      return false;
    }
    return Boolean(await SpamModule.setSpamConfig(patch));
  },
  async syncSpamDatabase(): Promise<{
    success: boolean;
    importedCount: number;
    skippedNotModified: boolean;
    error: string;
    lastSyncAt: number;
    totalCount: number;
  }> {
    if (Platform.OS !== 'android' || !SpamModule?.syncSpamDatabase) {
      return {
        success: false,
        importedCount: 0,
        skippedNotModified: false,
        error: 'Unavailable',
        lastSyncAt: 0,
        totalCount: 0,
      };
    }
    return await SpamModule.syncSpamDatabase();
  },
};
