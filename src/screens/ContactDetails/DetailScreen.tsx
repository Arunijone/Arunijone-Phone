import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  AppIcon,
  BrandLogo,
  Dimensions,
  IconName,
  Spacing,
  Typography,
  useTheme,
} from '../../theme';
import {ContactAccount, ContactDetail, MessagingAppInfo, RecentCall} from '../../types';
import {useApp} from '../../context/AppContext';
import {samePhone} from '../../utils/phoneUtils';
import {
  BlockedBridge,
  CallLogBridge,
  ContactsBridge,
  SystemBridge,
} from '../../services/NativeBridges';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {
  ActionButtonsRow,
  QuickAction,
} from '../../components/buttons/ActionButtonsRow';
import {CallHistoryCard} from '../../components/calls/CallHistoryCard';
import {
  ListHeader,
  SegmentedGroup,
  SegmentedItem,
} from '../../components/common/SegmentedGroup';
import {ConfirmDialog, ChoiceDialog} from '../../components/common/ConfirmDialog';

interface DetailScreenProps {
  contactId: string;
  onBack: () => void;
  onEdit: (contactId: string) => void;
}

export const DetailScreen: React.FC<DetailScreenProps> = ({
  contactId,
  onBack,
  onEdit,
}) => {
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  const {
    settings,
    updateSettings,
    isDefaultDialer,
    blockedNumbers,
    simAccounts,
    placeCall,
    refreshAll,
  } = useApp();

  const [detail, setDetail] = useState<ContactDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<RecentCall[]>([]);
  const [messagingApps, setMessagingApps] = useState<MessagingAppInfo[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [photoZoomOpen, setPhotoZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [simDialogOpen, setSimDialogOpen] = useState(false);
  const [expandedApps, setExpandedApps] = useState<Record<string, boolean>>({});
  const [showTopName, setShowTopName] = useState(false);
  const [callingCardDismissed, setCallingCardDismissed] = useState(false);
  const [dismissPromptOpen, setDismissPromptOpen] = useState(false);
  const [callingCardOpen, setCallingCardOpen] = useState(false);
  const [defaultPhoneIdx, setDefaultPhoneIdx] = useState(0);
  const [defaultNumDialogOpen, setDefaultNumDialogOpen] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderText, setReminderText] = useState('');
  const [verifyKeysOpen, setVerifyKeysOpen] = useState(false);
  const [moveAccountOpen, setMoveAccountOpen] = useState(false);
  const [accounts, setAccounts] = useState<ContactAccount[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(`reminder_${contactId}`).then(v => {
      if (v) {
        setReminderText(v);
      }
    });
    AsyncStorage.getItem(`default_phone_${contactId}`).then(v => {
      if (v !== null) {
        setDefaultPhoneIdx(Number(v) || 0);
      }
    });
    ContactsBridge.getAccounts().then(setAccounts).catch(() => {});
  }, [contactId]);

  const load = useCallback(async () => {
    setLoading(true);
    const [data, apps] = await Promise.all([
      ContactsBridge.getContactDetail(contactId),
      SystemBridge.getInstalledMessagingApps(),
    ]);
    setDetail(data);
    const filteredApps = apps.filter(
      a => !settings.hiddenMessagingApps.includes(a.id),
    );
    const ordered: MessagingAppInfo[] = [];
    const mapsItem = filteredApps.find(a => a.id === 'maps');
    const meetItem = filteredApps.find(a => a.id === 'meet');
    const bizItem = filteredApps.find(a => a.id === 'whatsapp_biz');
    const waItem = filteredApps.find(a => a.id === 'whatsapp');
    if (mapsItem) {
      ordered.push(mapsItem);
    }
    if (meetItem) {
      ordered.push(meetItem);
    }
    if (bizItem) {
      ordered.push(bizItem);
    }
    ordered.push({
      id: 'arunijone_chat',
      packageName: bizItem?.packageName || waItem?.packageName || 'com.whatsapp',
      label: 'Arunijone Chat',
      installed: true,
    });
    for (const a of filteredApps) {
      if (a.id !== 'maps' && a.id !== 'meet' && a.id !== 'whatsapp_biz') {
        ordered.push(a);
      }
    }
    setMessagingApps(ordered);
    setExpandedApps({});
    setLoading(false);
    if (data && data.phones.length > 0) {
      const hist = await CallLogBridge.getHistoryForNumbers(
        data.phones.map(p => p.value),
      );
      setHistory(hist);
    } else {
      setHistory([]);
    }
  }, [contactId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <View
        style={[
          styles.loadingRoot,
          {backgroundColor: colors.surface, paddingTop: insets.top},
        ]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!detail) {
    return (
      <View
        style={[
          styles.loadingRoot,
          {backgroundColor: colors.surface, paddingTop: insets.top},
        ]}>
        <Text style={[Typography.bodyLarge, {color: colors.onSurfaceVariant}]}>
          Contact not found
        </Text>
      </View>
    );
  }

  const primaryPhone = detail.phones[0]?.value || '';
  const primaryEmail = detail.emails[0]?.value || '';
  const isBlocked =
    detail.phones.length > 0 &&
    detail.phones.every(p =>
      blockedNumbers.some(b => samePhone(b.number, p.value)),
    );

  const mapsApp = messagingApps.find(a => a.id === 'maps');
  const actions: QuickAction[] = [
    {
      key: 'call',
      icon: 'call',
      label: 'Call',
      disabled: !primaryPhone,
      onPress: () => primaryPhone && placeCall(primaryPhone, undefined, detail.id),
    },
    {
      key: 'message',
      icon: 'message',
      label: 'Message',
      disabled: !primaryPhone,
      onPress: () => primaryPhone && SystemBridge.openSms(primaryPhone),
    },
    {
      key: 'video',
      icon: 'videocam',
      label: 'Video',
      disabled: !primaryPhone,
      onPress: () => primaryPhone && SystemBridge.startVideoCall(primaryPhone),
    },
    {
      key: 'email',
      icon: 'email',
      label: 'Email',
      disabled: !primaryEmail,
      onPress: () => primaryEmail && SystemBridge.openEmail(primaryEmail),
    },
    ...(mapsApp
      ? [
          {
            key: 'location',
            icon: 'location_on' as IconName,
            label: 'Share location',
            onPress: () =>
              SystemBridge.openMessagingApp(mapsApp.packageName, primaryPhone),
          },
        ]
      : []),
  ];

  const hasInfoRows =
    detail.phones.length > 0 ||
    detail.emails.length > 0 ||
    detail.addresses.length > 0 ||
    detail.websites.length > 0 ||
    detail.events.length > 0 ||
    detail.relations.length > 0 ||
    Boolean(detail.company) ||
    Boolean(detail.notes) ||
    detail.groups.length > 0;

  return (
    <View
      style={[
        styles.root,
        {backgroundColor: colors.surface, paddingTop: insets.top},
      ]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}>
          <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
        </Pressable>
        <Text
          numberOfLines={1}
          style={[
            Typography.titleLarge,
            {
              color: colors.onSurface,
              flex: 1,
              marginHorizontal: 6,
              opacity: showTopName ? 1 : 0,
            },
          ]}>
          {detail.name}
        </Text>
        <View style={styles.topRight}>
          <Pressable
            onPress={async () => {
              const next = !detail.starred;
              setDetail({...detail, starred: next});
              await ContactsBridge.toggleStarred(detail.id, next);
              await refreshAll();
            }}
            android_ripple={{color: colors.outlineVariant, borderless: true}}
            style={styles.iconBtn}>
            <AppIcon
              name={detail.starred ? 'star' : 'star_outline'}
              size={24}
              color={detail.starred ? colors.primary : colors.onSurfaceVariant}
            />
          </Pressable>
          <Pressable
            onPress={() => onEdit(detail.id)}
            android_ripple={{color: colors.outlineVariant, borderless: true}}
            style={styles.iconBtn}>
            <AppIcon name="edit" size={22} color={colors.onSurfaceVariant} />
          </Pressable>
          <Pressable
            onPress={() => setMenuOpen(true)}
            android_ripple={{color: colors.outlineVariant, borderless: true}}
            style={styles.iconBtn}>
            <AppIcon
              name="more_vert"
              size={24}
              color={colors.onSurfaceVariant}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        scrollEventThrottle={16}
        onScroll={e => {
          const pastHeader = e.nativeEvent.contentOffset.y > 140;
          if (pastHeader !== showTopName) {
            setShowTopName(pastHeader);
          }
        }}
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 24)},
        ]}>
        <View style={styles.hero}>
          <Pressable
            onPress={() => {
              setZoomScale(1);
              setPhotoZoomOpen(true);
            }}>
            <ContactAvatar
              name={detail.name}
              photoUri={detail.photoUri}
              seed={detail.name}
              size={Dimensions.avatarDetail}
            />
          </Pressable>
          <Text
            style={[
              Typography.headlineMedium,
              styles.heroName,
              {color: colors.onSurface},
            ]}>
            {detail.name}
          </Text>
          {detail.company || detail.jobTitle ? (
            <Text
              style={[
                Typography.bodyMedium,
                {color: colors.onSurfaceVariant, marginTop: 4},
              ]}>
              {[detail.jobTitle, detail.company].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>

        <ActionButtonsRow actions={actions} />

        {!callingCardDismissed ? (
          <Pressable
            onPress={() => setCallingCardOpen(true)}
            style={{
              marginHorizontal: Spacing.lg,
              marginBottom: Spacing.md,
              borderRadius: 20,
              padding: Spacing.md,
              backgroundColor: colors.surfaceContainer,
              borderWidth: isDark ? 1 : 0,
              borderColor: colors.outlineVariant,
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.md,
            }}>
            <View
              style={{
                width: 44,
                height: 54,
                borderRadius: 10,
                backgroundColor: colors.primaryContainer,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <ContactAvatar
                name={detail.name}
                photoUri={detail.photoUri}
                seed={detail.name}
                size={34}
              />
            </View>
            <View style={{flex: 1}}>
              <Text style={[Typography.titleSmall, {color: colors.onSurface}]}>
                Try adding a calling card
              </Text>
              <Text
                style={[
                  Typography.bodySmall,
                  {color: colors.onSurfaceVariant, marginTop: 2},
                ]}>
                Customise how {detail.name} appears during calls
              </Text>
            </View>
            <Pressable
              onPress={e => {
                e.stopPropagation();
                setDismissPromptOpen(true);
              }}
              hitSlop={8}
              style={{padding: 4}}>
              <AppIcon name="close" size={18} color={colors.onSurfaceVariant} />
            </Pressable>
          </Pressable>
        ) : null}

        {detail.groups.length > 0 ? (
          <View style={{alignItems: 'center', marginBottom: Spacing.md}}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }}>
              <AppIcon name="person" size={14} color={colors.onSurfaceVariant} />
              <Text style={[Typography.labelMedium, {color: colors.onSurface}]}>
                {detail.groups[0]}
              </Text>
            </View>
          </View>
        ) : null}

        {hasInfoRows ? (
          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: colors.surfaceContainer,
                borderWidth: isDark ? 1 : 0,
                borderColor: colors.outlineVariant,
              },
            ]}>
            <Text
              style={[
                Typography.titleSmall,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Contact info
            </Text>

            {detail.phones.map((p, i) => (
              <InfoRow
                key={`p_${i}`}
                icon="call"
                value={p.value}
                label={p.label || 'Phone'}
                onPress={() => placeCall(p.value, undefined, detail.id)}
                secondaryTrailingIcon="videocam"
                onSecondaryTrailingPress={() => SystemBridge.startVideoCall(p.value)}
                trailingIcon="message"
                onTrailingPress={() => SystemBridge.openSms(p.value)}
              />
            ))}

            {detail.emails.map((e, i) => (
              <InfoRow
                key={`e_${i}`}
                icon="email"
                value={e.value}
                label={e.label || 'Email'}
                onPress={() => SystemBridge.openEmail(e.value)}
              />
            ))}

            {detail.addresses.map((a, i) => (
              <InfoRow
                key={`a_${i}`}
                icon="location_on"
                value={a.value}
                label={a.label || 'Address'}
              />
            ))}

            {detail.websites.map((w, i) => (
              <InfoRow
                key={`w_${i}`}
                icon="language"
                value={w}
                label="Website"
                onPress={() => SystemBridge.openUrl(w.startsWith('http') ? w : `https://${w}`)}
              />
            ))}

            {detail.events.map((ev, i) => (
              <InfoRow
                key={`ev_${i}`}
                icon="event"
                value={ev.date}
                label={ev.label || 'Event'}
              />
            ))}

            {detail.relations.map((r, i) => (
              <InfoRow
                key={`r_${i}`}
                icon="people"
                value={r.value}
                label={r.label || 'Relation'}
              />
            ))}

            {detail.notes ? (
              <InfoRow icon="notes" value={detail.notes} label="Notes" />
            ) : null}

            {detail.groups.length > 0 ? (
              <InfoRow
                icon="label"
                value={detail.groups.join(', ')}
                label="Labels"
              />
            ) : null}
          </View>
        ) : null}

        <CallHistoryCard history={history} />

        {messagingApps.length > 0 && (primaryPhone || mapsApp) ? (
          <View style={styles.connectedWrap}>
            <View
              style={[
                styles.connectedHeader,
                {
                  backgroundColor: colors.surfaceContainerHigh,
                  borderWidth: isDark ? 1 : 0,
                  borderColor: colors.outlineVariant,
                },
              ]}>
              <Text style={[Typography.titleSmall, {color: colors.onSurface}]}>
                Connected apps
              </Text>
            </View>
            {messagingApps.map((app, idx) => {
              const isExpanded = Boolean(expandedApps[app.id]);
              const isLast = idx === messagingApps.length - 1;
              return (
                <View
                  key={app.id}
                  style={[
                    styles.connectedCard,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderWidth: isDark ? 1 : 0,
                      borderColor: colors.outlineVariant,
                      borderBottomLeftRadius: isLast ? 20 : 4,
                      borderBottomRightRadius: isLast ? 20 : 4,
                    },
                  ]}>
                  <Pressable
                    onPress={() =>
                      setExpandedApps(prev => ({
                        ...prev,
                        [app.id]: !prev[app.id],
                      }))
                    }
                    android_ripple={{color: colors.outlineVariant}}
                    style={styles.settingRow}>
                    <BrandLogo id={app.id} size={26} />
                    <View style={styles.infoTextCol}>
                      <Text
                        style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                        {app.label}
                      </Text>
                      {app.id === 'maps' ? (
                        <Text
                          style={[
                            Typography.bodySmall,
                            {color: colors.onSurfaceVariant},
                          ]}>
                          Location sharing
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.chevronCircle,
                        {backgroundColor: colors.surfaceContainerHigh},
                      ]}>
                      <AppIcon
                        name={isExpanded ? 'expand_less' : 'expand_more'}
                        size={18}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  </Pressable>

                  {isExpanded ? (
                    <View style={styles.connectedSubList}>
                      {app.id === 'maps' ? (
                        <Pressable
                          onPress={() =>
                            SystemBridge.openMessagingApp(
                              app.packageName,
                              primaryPhone,
                            )
                          }
                          style={styles.connectedSubRow}>
                          <AppIcon
                            name="location_on"
                            size={20}
                            color={colors.onSurfaceVariant}
                          />
                          <Text
                            style={[
                              Typography.bodyMedium,
                              {color: colors.onSurface},
                            ]}>
                            Share your real-time location
                          </Text>
                        </Pressable>
                      ) : app.id === 'meet' ? (
                        <>
                          <Pressable
                            onPress={() =>
                              SystemBridge.startMeetCall(
                                app.packageName,
                                primaryEmail || primaryPhone,
                                true,
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="videocam"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <View style={styles.infoTextCol}>
                              <Text
                                style={[
                                  Typography.bodyMedium,
                                  {color: colors.onSurface},
                                ]}>
                                Video call on Meet
                              </Text>
                              {primaryEmail ? (
                                <Text
                                  style={[
                                    Typography.bodySmall,
                                    {color: colors.onSurfaceVariant},
                                  ]}>
                                  {primaryEmail}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              SystemBridge.startMeetCall(
                                app.packageName,
                                primaryEmail || primaryPhone,
                                false,
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="call"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <View style={styles.infoTextCol}>
                              <Text
                                style={[
                                  Typography.bodyMedium,
                                  {color: colors.onSurface},
                                ]}>
                                Voice call on Meet
                              </Text>
                              {primaryEmail ? (
                                <Text
                                  style={[
                                    Typography.bodySmall,
                                    {color: colors.onSurfaceVariant},
                                  ]}>
                                  {primaryEmail}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>
                        </>
                      ) : app.id === 'arunijone_chat' ? (
                        <>
                          <Pressable
                            onPress={() =>
                              SystemBridge.openWhatsAppAction(
                                app.packageName,
                                primaryPhone,
                                'message',
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="message"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <Text
                              style={[
                                Typography.bodyMedium,
                                {color: colors.onSurface},
                              ]}>
                              Message {primaryPhone}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              SystemBridge.openWhatsAppAction(
                                app.packageName,
                                primaryPhone,
                                'voice',
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="call"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <Text
                              style={[
                                Typography.bodyMedium,
                                {color: colors.onSurface},
                              ]}>
                              Voice call {primaryPhone}
                            </Text>
                          </Pressable>
                        </>
                      ) : (
                        <>
                          <Pressable
                            onPress={() =>
                              SystemBridge.openWhatsAppAction(
                                app.packageName,
                                primaryPhone,
                                'message',
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="message"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <Text
                              style={[
                                Typography.bodyMedium,
                                {color: colors.onSurface},
                              ]}>
                              Message {primaryPhone}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              SystemBridge.openWhatsAppAction(
                                app.packageName,
                                primaryPhone,
                                'video',
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="videocam"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <Text
                              style={[
                                Typography.bodyMedium,
                                {color: colors.onSurface},
                              ]}>
                              Video call {primaryPhone}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              SystemBridge.openWhatsAppAction(
                                app.packageName,
                                primaryPhone,
                                'voice',
                              )
                            }
                            style={styles.connectedSubRow}>
                            <AppIcon
                              name="call"
                              size={20}
                              color={colors.onSurfaceVariant}
                            />
                            <Text
                              style={[
                                Typography.bodyMedium,
                                {color: colors.onSurface},
                              ]}>
                              Voice call {primaryPhone}
                            </Text>
                          </Pressable>
                        </>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        <ListHeader title="Contact settings" />
        <SegmentedGroup>
          {(() => {
            const hasDefaultsRow = detail.phones.length > 0;
            const hasSimRow = simAccounts.length > 0;
            const hasBlockRow = isDefaultDialer && detail.phones.length > 0;
            const totalCount =
              8 +
              (hasDefaultsRow ? 1 : 0) +
              (hasSimRow ? 1 : 0) +
              (hasBlockRow ? 1 : 0);
            let idx = 0;
            const defaultSimId = settings.contactDefaultSim?.[detail.id] || '';
            const defaultSim = simAccounts.find(s => s.id === defaultSimId);
            const activeDefaultPhone =
              detail.phones[defaultPhoneIdx] || detail.phones[0];

            return (
              <>
                {hasDefaultsRow ? (
                  <SegmentedItem
                    index={idx++}
                    count={totalCount}
                    onPress={() => {
                      if (detail.phones.length > 1) {
                        setDefaultNumDialogOpen(true);
                      } else {
                        ToastAndroid.show(
                          `${activeDefaultPhone.value} is the default number`,
                          ToastAndroid.SHORT,
                        );
                      }
                    }}>
                    <View style={styles.settingRow}>
                      <AppIcon
                        name="check"
                        size={22}
                        color={colors.onSurfaceVariant}
                      />
                      <View style={styles.infoTextCol}>
                        <Text
                          style={[
                            Typography.bodyLarge,
                            {color: colors.onSurface},
                          ]}>
                          Defaults
                        </Text>
                        <Text
                          style={[
                            Typography.bodySmall,
                            {color: colors.onSurfaceVariant},
                          ]}>
                          {activeDefaultPhone.value} · {activeDefaultPhone.label}
                        </Text>
                      </View>
                    </View>
                  </SegmentedItem>
                ) : null}

                {hasSimRow ? (
                  <SegmentedItem
                    index={idx++}
                    count={totalCount}
                    onPress={() => setSimDialogOpen(true)}>
                    <View style={styles.settingRow}>
                      <AppIcon
                        name="sim_card"
                        size={22}
                        color={colors.onSurfaceVariant}
                      />
                      <View style={styles.infoTextCol}>
                        <Text
                          style={[
                            Typography.bodyLarge,
                            {color: colors.onSurface},
                          ]}>
                          Set calling SIM
                        </Text>
                        <Text
                          style={[
                            Typography.bodySmall,
                            {color: colors.onSurfaceVariant},
                          ]}>
                          {defaultSim
                            ? `SIM ${defaultSim.slotIndex + 1} · ${defaultSim.label}`
                            : 'Ask every time'}
                        </Text>
                      </View>
                    </View>
                  </SegmentedItem>
                ) : null}

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={async () => {
                    const nextUri = await ContactsBridge.pickRingtone(
                      detail.ringtoneUri,
                    );
                    setDetail({...detail, ringtoneUri: nextUri});
                  }}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="music_note"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <View style={styles.infoTextCol}>
                      <Text
                        style={[
                          Typography.bodyLarge,
                          {color: colors.onSurface},
                        ]}>
                        Contact ringtone
                      </Text>
                      <Text
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        {detail.ringtoneUri ? 'Custom ringtone' : 'Default'}
                      </Text>
                    </View>
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={async () => {
                    const next = !detail.sendToVoicemail;
                    await ContactsBridge.setSendToVoicemail(detail.id, next);
                    setDetail({...detail, sendToVoicemail: next});
                  }}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="voicemail"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <Text
                      style={[
                        Typography.bodyLarge,
                        {color: colors.onSurface, flex: 1},
                      ]}>
                      Send to voicemail
                    </Text>
                    <Switch
                      value={detail.sendToVoicemail}
                      onValueChange={async next => {
                        await ContactsBridge.setSendToVoicemail(
                          detail.id,
                          next,
                        );
                        setDetail({...detail, sendToVoicemail: next});
                      }}
                      trackColor={{
                        false: colors.surfaceContainerHighest,
                        true: colors.primary,
                      }}
                      thumbColor={
                        detail.sendToVoicemail ? colors.onPrimary : colors.outline
                      }
                    />
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={() => setReminderModalOpen(true)}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="event"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <View style={styles.infoTextCol}>
                      <Text
                        style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                        Reminders
                      </Text>
                      {reminderText ? (
                        <Text
                          numberOfLines={1}
                          style={[
                            Typography.bodySmall,
                            {color: colors.onSurfaceVariant},
                          ]}>
                          {reminderText}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={() => setVerifyKeysOpen(true)}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="info"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <View style={styles.infoTextCol}>
                      <Text
                        style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                        Verify keys
                      </Text>
                      <Text
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        Verify end-to-end encryption with this contact
                      </Text>
                    </View>
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={async () => {
                    await ContactsBridge.shareContactVcf(detail.id);
                  }}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="share"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <Text
                      style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                      Share contact
                    </Text>
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={() => {
                    ToastAndroid.show(
                      `Shortcut ready for ${detail.name}`,
                      ToastAndroid.SHORT,
                    );
                  }}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="add"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <Text
                      style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                      Add to home screen
                    </Text>
                  </View>
                </SegmentedItem>

                <SegmentedItem
                  index={idx++}
                  count={totalCount}
                  onPress={() => setMoveAccountOpen(true)}>
                  <View style={styles.settingRow}>
                    <AppIcon
                      name="person"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                    <Text
                      style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                      Move to another account
                    </Text>
                  </View>
                </SegmentedItem>

                {hasBlockRow ? (
                  <SegmentedItem
                    index={idx++}
                    count={totalCount}
                    onPress={async () => {
                      if (isBlocked) {
                        for (const p of detail.phones) {
                          await BlockedBridge.unblockNumber(p.value);
                        }
                        ToastAndroid.show(
                          'Numbers unblocked',
                          ToastAndroid.SHORT,
                        );
                        await refreshAll();
                      } else {
                        setConfirmBlock(true);
                      }
                    }}>
                    <View style={styles.settingRow}>
                      <AppIcon name="block" size={22} color={colors.error} />
                      <Text
                        style={[Typography.bodyLarge, {color: colors.error}]}>
                        {isBlocked ? 'Unblock numbers' : 'Block numbers'}
                      </Text>
                    </View>
                  </SegmentedItem>
                ) : null}

                <SegmentedItem
                  index={idx}
                  count={totalCount}
                  onPress={() => setConfirmDelete(true)}>
                  <View style={styles.settingRow}>
                    <AppIcon name="delete" size={22} color={colors.error} />
                    <Text style={[Typography.bodyLarge, {color: colors.error}]}>
                      Delete
                    </Text>
                  </View>
                </SegmentedItem>
              </>
            );
          })()}
        </SegmentedGroup>
      </ScrollView>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setMenuOpen(false)}>
          <View
            style={[
              styles.dropdown,
              {
                top: insets.top + 52,
                backgroundColor: colors.surfaceContainerHigh,
              },
            ]}>
            <DropdownRow
              icon="share"
              label="Share contact"
              onPress={async () => {
                setMenuOpen(false);
                await ContactsBridge.shareContactVcf(detail.id);
              }}
            />
            <DropdownRow
              icon="music_note"
              label="Set ringtone"
              onPress={async () => {
                setMenuOpen(false);
                const nextUri = await ContactsBridge.pickRingtone(
                  detail.ringtoneUri,
                );
                setDetail({...detail, ringtoneUri: nextUri});
              }}
            />
            <DropdownRow
              icon="voicemail"
              label={
                detail.sendToVoicemail
                  ? 'Unroute from voicemail'
                  : 'Route to voicemail'
              }
              onPress={async () => {
                setMenuOpen(false);
                const next = !detail.sendToVoicemail;
                await ContactsBridge.setSendToVoicemail(detail.id, next);
                setDetail({...detail, sendToVoicemail: next});
              }}
            />
            {isDefaultDialer && detail.phones.length > 0 ? (
              <DropdownRow
                icon="block"
                label={isBlocked ? 'Unblock numbers' : 'Block numbers'}
                onPress={async () => {
                  setMenuOpen(false);
                  if (isBlocked) {
                    for (const p of detail.phones) {
                      await BlockedBridge.unblockNumber(p.value);
                    }
                    ToastAndroid.show('Numbers unblocked', ToastAndroid.SHORT);
                    await refreshAll();
                  } else {
                    setConfirmBlock(true);
                  }
                }}
              />
            ) : null}
            <DropdownRow
              icon="delete"
              label="Delete"
              destructive
              onPress={() => {
                setMenuOpen(false);
                setConfirmDelete(true);
              }}
            />
          </View>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={confirmDelete}
        icon="delete"
        title="Delete contact?"
        body={`"${detail.name}" will be permanently deleted from your contacts.`}
        confirmLabel="Delete"
        destructive
        onDismiss={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          await ContactsBridge.deleteContact(detail.id);
          await refreshAll();
          onBack();
        }}
      />

      <ConfirmDialog
        visible={confirmBlock}
        icon="block"
        title={`Block ${detail.name}?`}
        body="You will no longer receive calls or texts from their numbers."
        confirmLabel="Block"
        destructive
        onDismiss={() => setConfirmBlock(false)}
        onConfirm={async () => {
          setConfirmBlock(false);
          for (const p of detail.phones) {
            await BlockedBridge.blockNumber(p.value);
          }
          ToastAndroid.show('Numbers blocked', ToastAndroid.SHORT);
          await refreshAll();
        }}
      />

      <ChoiceDialog
        visible={simDialogOpen}
        title="Default SIM for calling"
        options={[
          {value: '', label: 'Ask every time'},
          ...simAccounts.map(s => ({
            value: s.id,
            label: `SIM ${s.slotIndex + 1} · ${s.label}`,
          })),
        ]}
        selected={settings.contactDefaultSim?.[detail.id] || ''}
        onSelect={simId => {
          const next = {...(settings.contactDefaultSim || {})};
          if (simId) {
            next[detail.id] = simId;
          } else {
            delete next[detail.id];
          }
          updateSettings({contactDefaultSim: next});
        }}
        onDismiss={() => setSimDialogOpen(false)}
      />

      <Modal
        visible={photoZoomOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoZoomOpen(false)}>
        <View style={styles.zoomBackdrop}>
          <Pressable
            onPress={() => setPhotoZoomOpen(false)}
            style={[styles.zoomCloseBtn, {top: insets.top + 12}]}>
            <AppIcon name="close" size={28} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => setZoomScale(s => (s >= 2.2 ? 1 : s + 0.6))}
            style={styles.zoomContent}>
            {detail.photoUri ? (
              <Image
                source={{uri: detail.photoUri}}
                resizeMode="contain"
                style={[
                  styles.zoomImage,
                  {transform: [{scale: zoomScale}]},
                ]}
              />
            ) : (
              <View style={{transform: [{scale: zoomScale}]}}>
                <ContactAvatar
                  name={detail.name}
                  seed={detail.name}
                  size={220}
                />
              </View>
            )}
          </Pressable>
          <View style={[styles.zoomControls, {bottom: Math.max(insets.bottom, 24)}]}>
            <Pressable
              onPress={() => setZoomScale(s => Math.max(1, s - 0.5))}
              style={styles.zoomPill}>
              <Text style={styles.zoomPillText}>-</Text>
            </Pressable>
            <Text style={styles.zoomLabel}>{Math.round(zoomScale * 100)}%</Text>
            <Pressable
              onPress={() => setZoomScale(s => Math.min(3, s + 0.5))}
              style={styles.zoomPill}>
              <Text style={styles.zoomPillText}>+</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={dismissPromptOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDismissPromptOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
          onPress={() => setDismissPromptOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{
              width: '100%',
              maxWidth: 340,
              borderRadius: 28,
              padding: 22,
              backgroundColor: colors.surfaceContainerHigh,
              gap: 18,
            }}>
            <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
              Dismiss this suggestion for all contacts or only this contact?
            </Text>
            <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 16}}>
              <Pressable
                onPress={() => {
                  setDismissPromptOpen(false);
                  setCallingCardDismissed(true);
                }}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  All contacts
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setDismissPromptOpen(false);
                  setCallingCardDismissed(true);
                }}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  This contact
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={callingCardOpen}
        animationType="slide"
        onRequestClose={() => setCallingCardOpen(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.surface,
            paddingTop: insets.top,
            paddingBottom: Math.max(insets.bottom, 20),
            paddingHorizontal: Spacing.lg,
          }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: 56,
            }}>
            <Pressable onPress={() => setCallingCardOpen(false)} hitSlop={8}>
              <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
            </Pressable>
            <Pressable
              onPress={() => {
                setCallingCardOpen(false);
                onEdit(detail.id);
              }}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: colors.primary,
              }}>
              <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
                Edit photo
              </Text>
            </Pressable>
          </View>
          <View
            style={{
              flex: 1,
              marginVertical: 16,
              borderRadius: 28,
              backgroundColor: colors.surfaceContainerHigh,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
            }}>
            <Text style={[Typography.labelMedium, {color: colors.onSurfaceVariant}]}>
              Incoming call
            </Text>
            <Text style={[Typography.headlineMedium, {color: colors.onSurface}]}>
              {detail.name}
            </Text>
            <ContactAvatar
              name={detail.name}
              photoUri={detail.photoUri}
              seed={detail.name}
              size={140}
            />
          </View>
        </View>
      </Modal>

      <ChoiceDialog
        visible={defaultNumDialogOpen}
        title="Default phone number"
        options={detail.phones.map((p, i) => ({
          value: i,
          label: `${p.value} · ${p.label}`,
        }))}
        selected={defaultPhoneIdx}
        onSelect={async i => {
          setDefaultPhoneIdx(i);
          await AsyncStorage.setItem(`default_phone_${detail.id}`, String(i));
        }}
        onDismiss={() => setDefaultNumDialogOpen(false)}
      />

      <Modal
        visible={reminderModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReminderModalOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
          onPress={() => setReminderModalOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{
              width: '100%',
              maxWidth: 340,
              borderRadius: 24,
              padding: 20,
              backgroundColor: colors.surfaceContainerHigh,
              gap: 14,
            }}>
            <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
              Reminder for {detail.name}
            </Text>
            <TextInput
              value={reminderText}
              onChangeText={setReminderText}
              placeholder="Add a reminder note..."
              placeholderTextColor={colors.onSurfaceVariant}
              multiline
              style={[
                Typography.bodyMedium,
                {
                  backgroundColor: colors.surfaceContainer,
                  color: colors.onSurface,
                  borderRadius: 14,
                  padding: 12,
                  minHeight: 80,
                  textAlignVertical: 'top',
                },
              ]}
            />
            <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 16}}>
              <Pressable
                onPress={async () => {
                  setReminderText('');
                  await AsyncStorage.removeItem(`reminder_${detail.id}`);
                  setReminderModalOpen(false);
                }}>
                <Text style={[Typography.labelLarge, {color: colors.error}]}>
                  Clear
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await AsyncStorage.setItem(
                    `reminder_${detail.id}`,
                    reminderText.trim(),
                  );
                  setReminderModalOpen(false);
                  ToastAndroid.show('Reminder saved', ToastAndroid.SHORT);
                }}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  Save
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={verifyKeysOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVerifyKeysOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
          onPress={() => setVerifyKeysOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{
              width: '100%',
              maxWidth: 340,
              borderRadius: 24,
              padding: 20,
              backgroundColor: colors.surfaceContainerHigh,
              gap: 12,
            }}>
            <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
              Verify keys
            </Text>
            <Text style={[Typography.bodyMedium, {color: colors.onSurfaceVariant}]}>
              End-to-end encryption keys are managed by Google Contact Key Verification when both devices use Google Messages or Meet.
            </Text>
            <View style={{alignItems: 'flex-end', marginTop: 6}}>
              <Pressable onPress={() => setVerifyKeysOpen(false)}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  Close
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={moveAccountOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoveAccountOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}
          onPress={() => setMoveAccountOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={{
              width: '100%',
              maxWidth: 340,
              borderRadius: 24,
              padding: 20,
              backgroundColor: colors.surfaceContainerHigh,
              gap: 12,
            }}>
            <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
              Device accounts
            </Text>
            {accounts.length === 0 ? (
              <Text style={[Typography.bodyMedium, {color: colors.onSurfaceVariant}]}>
                No additional accounts found on this device.
              </Text>
            ) : (
              accounts.map(acc => (
                <Pressable
                  key={acc.key}
                  onPress={() => {
                    setMoveAccountOpen(false);
                    onEdit(detail.id);
                  }}
                  style={{paddingVertical: 10}}>
                  <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                    {acc.name}
                  </Text>
                  <Text style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
                    {acc.label}
                  </Text>
                </Pressable>
              ))
            )}
            <View style={{alignItems: 'flex-end'}}>
              <Pressable onPress={() => setMoveAccountOpen(false)}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const InfoRow: React.FC<{
  icon: IconName;
  value: string;
  label: string;
  onPress?: () => void;
  secondaryTrailingIcon?: IconName;
  onSecondaryTrailingPress?: () => void;
  trailingIcon?: IconName;
  onTrailingPress?: () => void;
}> = ({
  icon,
  value,
  label,
  onPress,
  secondaryTrailingIcon,
  onSecondaryTrailingPress,
  trailingIcon,
  onTrailingPress,
}) => {
  const {colors, isDark} = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={{color: colors.outlineVariant}}
      style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <AppIcon name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.infoTextCol}>
        <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
          {value}
        </Text>
        <Text style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
          {label}
        </Text>
      </View>
      {secondaryTrailingIcon && onSecondaryTrailingPress ? (
        <Pressable
          onPress={onSecondaryTrailingPress}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.trailingBtn}>
          <AppIcon
            name={secondaryTrailingIcon}
            size={22}
            color={colors.onSurfaceVariant}
          />
        </Pressable>
      ) : null}
      {trailingIcon && onTrailingPress ? (
        <Pressable
          onPress={onTrailingPress}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.trailingBtn}>
          <AppIcon
            name={trailingIcon}
            size={22}
            color={colors.onSurfaceVariant}
          />
        </Pressable>
      ) : null}
    </Pressable>
  );
};

const DropdownRow: React.FC<{
  icon: IconName;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}> = ({icon, label, destructive, onPress}) => {
  const {colors, isDark} = useTheme();
  const tint = destructive ? colors.error : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{color: colors.outlineVariant}}
      style={styles.dropdownItem}>
      <AppIcon name={icon} size={20} color={tint} />
      <Text style={[Typography.bodyLarge, {color: tint}]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    height: Dimensions.topAppBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: Spacing.sm,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  heroName: {
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  infoCard: {
    marginHorizontal: Spacing.lg,
    borderRadius: 24,
    padding: Spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  infoIcon: {
    width: 40,
    alignItems: 'flex-start',
  },
  infoTextCol: {
    flex: 1,
  },
  trailingBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    gap: Spacing.lg,
  },
  connectedWrap: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    gap: 2,
  },
  connectedHeader: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  connectedCard: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    overflow: 'hidden',
  },
  chevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectedSubList: {
    paddingLeft: 56,
    paddingRight: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  connectedSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 8,
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomCloseBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomContent: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomImage: {
    width: '92%',
    height: '70%',
  },
  zoomControls: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: 'rgba(30,30,30,0.85)',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 24,
  },
  zoomPill: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPillText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '600',
  },
  zoomLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    minWidth: 44,
    textAlign: 'center',
  },
  menuBackdrop: {
    flex: 1,
  },
  dropdown: {
    position: 'absolute',
    right: Spacing.lg,
    minWidth: 220,
    borderRadius: 16,
    paddingVertical: Spacing.xs,
    elevation: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
});
