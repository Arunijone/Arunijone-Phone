export type ThemeMode = 'system' | 'light' | 'dark';
export type NameOrder = 'givenFirst' | 'familyFirst';

export type CallType = 'incoming' | 'outgoing' | 'missed' | 'rejected' | 'blocked' | 'voicemail';

export interface RecentCall {
  id: string;
  ids: string[];
  number: string;
  formattedNumber: string;
  name: string | null;
  contactId: string | null;
  photoUri: string | null;
  type: CallType;
  date: number;
  duration: number;
  count: number;
  isCommercial: boolean;
  isBlocked: boolean;
  label?: string;
}

export interface ContactSummary {
  id: string;
  name: string;
  sortKey: string;
  otherNames: string[];
  numbers: string[];
  photoUri: string | null;
  starred: boolean;
  accountKey?: string;
}

export interface TypedValue {
  id?: string;
  value: string;
  type: number;
  label: string;
}

export interface ContactEvent {
  date: string;
  type: number;
  label: string;
}

export interface ContactDetail {
  id: string;
  name: string;
  givenName: string;
  familyName: string;
  middleName: string;
  prefix: string;
  suffix: string;
  phoneticGiven: string;
  phoneticFamily: string;
  nickname: string;
  company: string;
  jobTitle: string;
  department: string;
  notes: string;
  photoUri: string | null;
  photoBase64?: string | null;
  starred: boolean;
  ringtoneUri: string | null;
  sendToVoicemail: boolean;
  accountName: string | null;
  accountType: string | null;
  phones: TypedValue[];
  emails: TypedValue[];
  addresses: TypedValue[];
  websites: string[];
  ims: TypedValue[];
  events: ContactEvent[];
  relations: TypedValue[];
  sips: string[];
  groups: string[];
}

export interface ContactAccount {
  key: string;
  name: string;
  type: string;
  label: string;
  count: number;
}

export type CallPhase =
  | 'connecting'
  | 'dialing'
  | 'ringing'
  | 'active'
  | 'holding'
  | 'disconnecting'
  | 'ended';

export type AudioRoute = 'earpiece' | 'speaker' | 'bluetooth' | 'wired';

export interface CallUi {
  id: string;
  number: string;
  name: string;
  label: string | null;
  photoUri: string | null;
  phase: CallPhase;
  startedAt: number | null;
  isConference: boolean;
  isCommercial: boolean;
  canHold: boolean;
  canSwap: boolean;
  canMerge: boolean;
}

export interface AudioState {
  isMuted: boolean;
  route: AudioRoute;
  supportedRoutes: AudioRoute[];
}

export interface BlockedNumber {
  id: string;
  number: string;
  formattedNumber: string;
  contactName: string | null;
}

export interface SimAccount {
  id: string;
  label: string;
  slotIndex: number;
}

export interface MessagingAppInfo {
  id: string;
  packageName: string;
  label: string;
  installed: boolean;
}

export interface AppSettingsState {
  theme: ThemeMode;
  dynamicColor: boolean;
  sortOrder: NameOrder;
  nameFormat: NameOrder;
  preferNicknames: boolean;
  hiddenAccounts: string[];
  defaultAccount: string | null;
  dialpadTones: boolean;
  dialpadVibration: boolean;
  blockCommercialCalls: boolean;
  hiddenMessagingApps: string[];
  backupEnabled: boolean;
  backupFolderUri: string | null;
  backupFolderName: string | null;
  backupKeep: number;
  lastBackupTime: number | null;
  lastBackupCount: number;
  lastBackupFile: string | null;
  lastBackupError: string | null;
  contactDefaultSim: Record<string, string>;
  quickResponses: string[];
  autoRecordUnknown: boolean;
  recordRetentionDays: number;
}

export interface CallRecordingItem {
  id: string;
  fileName: string;
  filePath: string;
  number: string;
  name: string;
  date: number;
  durationMs: number;
  sizeBytes: number;
  transcript?: string;
}

export type SpamClassification = 'SAFE' | 'SUSPECTED_SPAM' | 'CONFIRMED_SPAM';

export interface SpamClassificationInfo {
  number: string;
  e164: string;
  classification: SpamClassification;
  category: string;
  reportCount: number;
  confidenceScore: number;
  reason: string;
  source: string;
  userMarkedSafe: boolean;
}

export interface SpamConfigInfo {
  autoBlockConfirmedSpam: boolean;
  confirmedThreshold: number;
  suspectedThreshold: number;
  feedUrl: string;
  feedVersion: string;
  lastSyncAt: number;
  totalCount: number;
}
