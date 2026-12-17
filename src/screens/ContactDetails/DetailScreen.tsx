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
  ToastAndroid,
  View,
} from 'react-native';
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
import {ContactDetail, MessagingAppInfo, RecentCall} from '../../types';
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
  const {colors} = useTheme();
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

  const load = useCallback(async () => {
    setLoading(true);
    const [data, apps] = await Promise.all([
      ContactsBridge.getContactDetail(contactId),
      SystemBridge.getInstalledMessagingApps(),
    ]);
    setDetail(data);
    setMessagingApps(
      apps.filter(a => !settings.hiddenMessagingApps.includes(a.id)),
    );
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

        {hasInfoRows ? (
          <View
            style={[
              styles.infoCard,
              {backgroundColor: colors.surfaceContainerLow},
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

        {messagingApps.length > 0 && primaryPhone ? (
          <>
            <ListHeader title="Connected apps" />
            <SegmentedGroup>
              {messagingApps.map((app, idx) => (
                <SegmentedItem
                  key={app.id}
                  index={idx}
                  count={messagingApps.length}
                  onPress={() =>
                    SystemBridge.openMessagingApp(app.packageName, primaryPhone)
                  }>
                  <View style={styles.settingRow}>
                    <BrandLogo id={app.id} size={26} />
                    <Text
                      style={[
                        Typography.bodyLarge,
                        {color: colors.onSurface, flex: 1},
                      ]}>
                      {app.label}
                    </Text>
                    <AppIcon
                      name="expand_more"
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </View>
                </SegmentedItem>
              ))}
            </SegmentedGroup>
          </>
        ) : null}

        <ListHeader title="Contact settings" />
        <SegmentedGroup>
          {(() => {
            const hasSimRow = simAccounts.length > 0;
            const hasBlockRow = isDefaultDialer && detail.phones.length > 0;
            const totalCount =
              4 + (hasSimRow ? 1 : 0) + (hasBlockRow ? 1 : 0);
            let idx = 0;
            const defaultSimId = settings.contactDefaultSim?.[detail.id] || '';
            const defaultSim = simAccounts.find(s => s.id === defaultSimId);

            return (
              <>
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
                          Default SIM for calling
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
  const {colors} = useTheme();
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
  const {colors} = useTheme();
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
