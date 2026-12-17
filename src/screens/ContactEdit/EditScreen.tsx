import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {ContactAccount, TypedValue} from '../../types';
import {ContactsBridge} from '../../services/NativeBridges';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';

interface EditScreenProps {
  contactId?: string;
  initialPhone?: string;
  onClose: () => void;
  onSaved: (savedId: string) => void;
}

export const EditScreen: React.FC<EditScreenProps> = ({
  contactId,
  initialPhone,
  onClose,
  onSaved,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {refreshAll} = useApp();

  const [loading, setLoading] = useState(Boolean(contactId));
  const [saving, setSaving] = useState(false);

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [nickname, setNickname] = useState('');
  const [company, setCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [phones, setPhones] = useState<TypedValue[]>(
    initialPhone ? [{value: initialPhone, type: 2, label: 'Mobile'}] : [{value: '', type: 2, label: 'Mobile'}],
  );
  const [emails, setEmails] = useState<TypedValue[]>([{value: '', type: 1, label: 'Home'}]);
  const [addresses, setAddresses] = useState<TypedValue[]>([]);
  const [websites, setWebsites] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<ContactAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<ContactAccount | null>(null);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    ContactsBridge.getAccounts().then(accs => {
      setAccounts(accs);
      if (accs.length > 0) {
        setSelectedAccount(accs[0]);
      }
    });
    if (contactId) {
      ContactsBridge.getContactDetail(contactId).then(d => {
        if (d) {
          setGivenName(d.givenName || d.name || '');
          setFamilyName(d.familyName || '');
          setNickname(d.nickname || '');
          setCompany(d.company || '');
          setJobTitle(d.jobTitle || '');
          setNotes(d.notes || '');
          setPhotoUri(d.photoUri);
          setPhones(
            d.phones.length > 0
              ? d.phones
              : [{value: '', type: 2, label: 'Mobile'}],
          );
          setEmails(
            d.emails.length > 0
              ? d.emails
              : [{value: '', type: 1, label: 'Home'}],
          );
          setAddresses(d.addresses || []);
          setWebsites(d.websites || []);
          if (d.nickname || d.addresses.length > 0 || d.websites.length > 0 || d.notes) {
            setShowMore(true);
          }
        }
        setLoading(false);
      });
    }
  }, [contactId]);

  const handleSave = async () => {
    const cleanPhones = phones.filter(p => p.value.trim().length > 0);
    const cleanEmails = emails.filter(e => e.value.trim().length > 0);
    const hasContent =
      givenName.trim() ||
      familyName.trim() ||
      company.trim() ||
      cleanPhones.length > 0 ||
      cleanEmails.length > 0;

    if (!hasContent) {
      ToastAndroid.show('Enter a name or phone number', ToastAndroid.SHORT);
      return;
    }

    setSaving(true);
    const savedId = await ContactsBridge.saveContact({
      id: contactId,
      givenName: givenName.trim(),
      familyName: familyName.trim(),
      nickname: nickname.trim(),
      company: company.trim(),
      jobTitle: jobTitle.trim(),
      notes: notes.trim(),
      phones: cleanPhones,
      emails: cleanEmails,
      addresses: addresses.filter(a => a.value.trim().length > 0),
      websites: websites.filter(w => w.trim().length > 0),
      accountName: selectedAccount?.name ?? null,
      accountType: selectedAccount?.type ?? null,
    });
    setSaving(false);

    if (savedId) {
      await refreshAll();
      onSaved(savedId);
    } else {
      ToastAndroid.show('Unable to save contact', ToastAndroid.SHORT);
    }
  };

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

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[
        styles.root,
        {backgroundColor: colors.surface, paddingTop: insets.top},
      ]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onClose}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}>
          <AppIcon name="close" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={[Typography.titleLarge, styles.topTitle, {color: colors.onSurface}]}>
          {contactId ? 'Edit contact' : 'Create contact'}
        </Text>
        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={[styles.saveBtn, {backgroundColor: colors.primary}]}>
          <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 32)},
        ]}>
        {!contactId && accounts.length > 0 && selectedAccount ? (
          <View
            style={[
              styles.accountPill,
              {backgroundColor: colors.surfaceContainer},
            ]}>
            <AppIcon name="smartphone" size={18} color={colors.primary} />
            <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>
              Saving to {selectedAccount.label || selectedAccount.name}
            </Text>
          </View>
        ) : null}

        <View style={styles.avatarWrap}>
          <ContactAvatar
            name={givenName || familyName}
            photoUri={photoUri}
            size={88}
          />
        </View>

        <View style={styles.section}>
          <FieldInput
            icon="person"
            placeholder="First name"
            value={givenName}
            onChangeText={setGivenName}
          />
          <FieldInput
            placeholder="Last name"
            value={familyName}
            onChangeText={setFamilyName}
          />
          <FieldInput
            icon="business"
            placeholder="Company"
            value={company}
            onChangeText={setCompany}
          />
          <FieldInput
            placeholder="Job title"
            value={jobTitle}
            onChangeText={setJobTitle}
          />
        </View>

        <View style={styles.section}>
          {phones.map((p, idx) => (
            <FieldInput
              key={`ph_${idx}`}
              icon={idx === 0 ? 'call' : undefined}
              placeholder="Phone"
              value={p.value}
              keyboardType="phone-pad"
              onChangeText={val => {
                const next = [...phones];
                next[idx] = {...next[idx], value: val};
                setPhones(next);
              }}
              onRemove={
                phones.length > 1
                  ? () => setPhones(phones.filter((_, i) => i !== idx))
                  : undefined
              }
            />
          ))}
          <Pressable
            onPress={() =>
              setPhones([...phones, {value: '', type: 2, label: 'Mobile'}])
            }
            style={styles.addMoreRow}>
            <AppIcon name="add" size={20} color={colors.primary} />
            <Text style={[Typography.labelLarge, {color: colors.primary}]}>
              Add phone
            </Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          {emails.map((e, idx) => (
            <FieldInput
              key={`em_${idx}`}
              icon={idx === 0 ? 'email' : undefined}
              placeholder="Email"
              value={e.value}
              keyboardType="email-address"
              onChangeText={val => {
                const next = [...emails];
                next[idx] = {...next[idx], value: val};
                setEmails(next);
              }}
              onRemove={
                emails.length > 1
                  ? () => setEmails(emails.filter((_, i) => i !== idx))
                  : undefined
              }
            />
          ))}
          <Pressable
            onPress={() =>
              setEmails([...emails, {value: '', type: 1, label: 'Home'}])
            }
            style={styles.addMoreRow}>
            <AppIcon name="add" size={20} color={colors.primary} />
            <Text style={[Typography.labelLarge, {color: colors.primary}]}>
              Add email
            </Text>
          </Pressable>
        </View>

        {!showMore ? (
          <Pressable
            onPress={() => setShowMore(true)}
            style={styles.moreFieldsBtn}>
            <AppIcon name="expand_more" size={20} color={colors.primary} />
            <Text style={[Typography.labelLarge, {color: colors.primary}]}>
              More fields
            </Text>
          </Pressable>
        ) : (
          <View style={styles.section}>
            <FieldInput
              icon="face"
              placeholder="Nickname"
              value={nickname}
              onChangeText={setNickname}
            />
            {addresses.map((a, idx) => (
              <FieldInput
                key={`ad_${idx}`}
                icon={idx === 0 ? 'location_on' : undefined}
                placeholder="Address"
                value={a.value}
                onChangeText={val => {
                  const next = [...addresses];
                  next[idx] = {...next[idx], value: val};
                  setAddresses(next);
                }}
                onRemove={() =>
                  setAddresses(addresses.filter((_, i) => i !== idx))
                }
              />
            ))}
            <Pressable
              onPress={() =>
                setAddresses([
                  ...addresses,
                  {value: '', type: 1, label: 'Home'},
                ])
              }
              style={styles.addMoreRow}>
              <AppIcon name="add" size={20} color={colors.primary} />
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                Add address
              </Text>
            </Pressable>

            {websites.map((w, idx) => (
              <FieldInput
                key={`wb_${idx}`}
                icon={idx === 0 ? 'language' : undefined}
                placeholder="Website"
                value={w}
                keyboardType="url"
                onChangeText={val => {
                  const next = [...websites];
                  next[idx] = val;
                  setWebsites(next);
                }}
                onRemove={() =>
                  setWebsites(websites.filter((_, i) => i !== idx))
                }
              />
            ))}
            <Pressable
              onPress={() => setWebsites([...websites, ''])}
              style={styles.addMoreRow}>
              <AppIcon name="add" size={20} color={colors.primary} />
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                Add website
              </Text>
            </Pressable>

            <FieldInput
              icon="notes"
              placeholder="Notes"
              value={notes}
              multiline
              onChangeText={setNotes}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const FieldInput: React.FC<{
  icon?: any;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: any;
  multiline?: boolean;
  onRemove?: () => void;
}> = ({
  icon,
  placeholder,
  value,
  onChangeText,
  keyboardType,
  multiline,
  onRemove,
}) => {
  const {colors} = useTheme();
  return (
    <View style={styles.fieldRow}>
      <View style={styles.fieldIcon}>
        {icon ? (
          <AppIcon name={icon} size={22} color={colors.onSurfaceVariant} />
        ) : null}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[
          Typography.bodyLarge,
          styles.textInput,
          {
            color: colors.onSurface,
            borderColor: colors.outline,
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      />
      {onRemove ? (
        <Pressable onPress={onRemove} style={styles.removeBtn}>
          <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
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
    paddingHorizontal: Spacing.sm,
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
  },
  saveBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: Spacing.sm,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: Spacing.md,
  },
  avatarWrap: {
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  section: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  fieldIcon: {
    width: 32,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  removeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingLeft: 40,
    paddingVertical: 4,
  },
  moreFieldsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
});
