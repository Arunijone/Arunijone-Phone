import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {ContactAccount, TypedValue} from '../../types';
import {
  COUNTRY_CODES,
  CountryCode,
  detectCountryFromNumber,
} from '../../constants/countries';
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
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [callingCardUri, setCallingCardUri] = useState<string | null>(null);
  const [callingCardOpen, setCallingCardOpen] = useState(false);

  const [phones, setPhones] = useState<TypedValue[]>(
    initialPhone
      ? [{value: initialPhone, type: 2, label: 'Mobile'}]
      : [{value: '', type: 2, label: 'Mobile'}],
  );
  const [phoneCountries, setPhoneCountries] = useState<CountryCode[]>([
    detectCountryFromNumber(initialPhone || ''),
  ]);
  const [countryPickerIdx, setCountryPickerIdx] = useState<number | null>(null);
  const [countrySearch, setCountrySearch] = useState('');

  const [emails, setEmails] = useState<TypedValue[]>([
    {value: '', type: 1, label: 'Home'},
  ]);
  const [addresses, setAddresses] = useState<TypedValue[]>([]);
  const [websites, setWebsites] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<ContactAccount[]>([]);
  const [selectedAccount, setSelectedAccount] =
    useState<ContactAccount | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    const s1 = Keyboard.addListener('keyboardDidShow', e => {
      setKeyboardHeight(e.endCoordinates?.height || 280);
    });
    const s2 = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  useEffect(() => {
    ContactsBridge.getAccounts().then(accs => {
      setAccounts(accs);
      if (accs.length > 0) {
        setSelectedAccount(accs[0]);
      }
    });
    if (contactId) {
      AsyncStorage.getItem(`calling_card_${contactId}`).then(uri => {
        if (uri) {
          setCallingCardUri(uri);
        }
      });
      ContactsBridge.getContactDetail(contactId).then(d => {
        if (d) {
          setGivenName(d.givenName || d.name || '');
          setFamilyName(d.familyName || '');
          setNickname(d.nickname || '');
          setCompany(d.company || '');
          setJobTitle(d.jobTitle || '');
          setNotes(d.notes || '');
          setPhotoUri(d.photoUri);
          const rawLoaded =
            d.phones.length > 0
              ? d.phones
              : [{value: '', type: 2, label: 'Mobile'}];
          const seenNums = new Set<string>();
          const loadedPhones = rawLoaded.filter(p => {
            const digits = p.value.replace(/\D/g, '');
            const key = digits.length >= 10 ? digits.slice(-10) : digits || p.value;
            if (key && seenNums.has(key)) {
              return false;
            }
            if (key) {
              seenNums.add(key);
            }
            return true;
          });
          setPhones(loadedPhones);
          setPhoneCountries(
            loadedPhones.map(p => detectCountryFromNumber(p.value)),
          );
          setEmails(
            d.emails.length > 0
              ? d.emails
              : [{value: '', type: 1, label: 'Home'}],
          );
          setAddresses(d.addresses || []);
          setWebsites(d.websites || []);
          if (
            d.nickname ||
            d.addresses.length > 0 ||
            d.websites.length > 0 ||
            d.notes
          ) {
            setShowMore(true);
          }
        }
        setLoading(false);
      });
    }
  }, [contactId]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) {
      return COUNTRY_CODES;
    }
    return COUNTRY_CODES.filter(
      c =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.iso.toLowerCase().includes(q),
    );
  }, [countrySearch]);

  const handlePickPhoto = async () => {
    const picked = await ContactsBridge.pickContactPhoto();
    if (picked) {
      setPhotoUri(picked.uri);
      setPhotoBase64(picked.base64);
    }
  };

  const handleSelectCountry = (idx: number, country: CountryCode) => {
    const nextCountries = [...phoneCountries];
    nextCountries[idx] = country;
    setPhoneCountries(nextCountries);

    const currentVal = phones[idx]?.value?.trim() || '';
    const oldCode = phoneCountries[idx]?.dialCode || '';
    let localPart = currentVal;
    if (currentVal.startsWith(oldCode)) {
      localPart = currentVal.slice(oldCode.length).trim();
    } else if (currentVal.startsWith('+')) {
      localPart = currentVal.replace(/^\+\d+\s*/, '');
    }
    const nextPhones = [...phones];
    nextPhones[idx] = {
      ...nextPhones[idx],
      value: localPart ? `${country.dialCode} ${localPart}` : `${country.dialCode} `,
    };
    setPhones(nextPhones);
    setCountryPickerIdx(null);
    setCountrySearch('');
  };

  const handleSave = async () => {
    const cleanPhones = phones
      .map((p, idx) => {
        const raw = p.value.trim();
        if (!raw) {
          return {...p, value: ''};
        }
        if (raw.startsWith('+')) {
          return {...p, value: raw};
        }
        const code = phoneCountries[idx]?.dialCode || '';
        return {...p, value: code ? `${code} ${raw}` : raw};
      })
      .filter(p => p.value.trim().length > 0 && !/^\+\d+$/.test(p.value.trim()));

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
      photoBase64,
      phones: cleanPhones,
      emails: cleanEmails,
      addresses: addresses.filter(a => a.value.trim().length > 0),
      websites: websites.filter(w => w.trim().length > 0),
      accountName: selectedAccount?.name ?? null,
      accountType: selectedAccount?.type ?? null,
    });
    setSaving(false);

    if (savedId) {
      if (callingCardUri) {
        await AsyncStorage.setItem(`calling_card_${savedId}`, callingCardUri);
        for (const p of cleanPhones) {
          const d = p.value.replace(/\D/g, '');
          const k = d.length >= 10 ? d.slice(-10) : d;
          if (k) {
            await AsyncStorage.setItem(`calling_card_num_${k}`, callingCardUri);
          }
        }
      } else {
        await AsyncStorage.removeItem(`calling_card_${savedId}`);
        for (const p of cleanPhones) {
          const d = p.value.replace(/\D/g, '');
          const k = d.length >= 10 ? d.slice(-10) : d;
          if (k) {
            await AsyncStorage.removeItem(`calling_card_num_${k}`);
          }
        }
      }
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
        <Text
          style={[
            Typography.titleLarge,
            styles.topTitle,
            {color: colors.onSurface},
          ]}>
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
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 32) + keyboardHeight},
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

        <View
          style={{
            marginHorizontal: Spacing.lg,
            marginBottom: Spacing.lg,
            borderRadius: 24,
            padding: Spacing.lg,
            backgroundColor: colors.surfaceContainer,
          }}>
          <Text
            style={[
              Typography.titleSmall,
              {color: colors.onSurface, marginBottom: Spacing.md},
            ]}>
            Picture & calling card
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-around',
            }}>
            <Pressable onPress={handlePickPhoto} style={{alignItems: 'center'}}>
              <View>
                <ContactAvatar
                  name={givenName || familyName}
                  photoUri={photoUri}
                  size={84}
                />
                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderColor: colors.surfaceContainer,
                    },
                  ]}>
                  <AppIcon
                    name="edit"
                    size={14}
                    color={colors.onPrimaryContainer}
                  />
                </View>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setCallingCardOpen(true)}
              style={{
                width: 72,
                height: 112,
                borderRadius: 16,
                backgroundColor: colors.surfaceContainerHigh,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }}>
              {callingCardUri ? (
                <Image
                  source={{uri: callingCardUri}}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : (
                <AppIcon
                  name="person"
                  size={28}
                  color={colors.onSurfaceVariant}
                />
              )}
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: colors.primaryContainer,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <AppIcon
                  name={callingCardUri ? 'edit' : 'add'}
                  size={14}
                  color={colors.onPrimaryContainer}
                />
              </View>
            </Pressable>
          </View>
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
          {phones.map((p, idx) => {
            const country = phoneCountries[idx] || COUNTRY_CODES[0];
            return (
              <View key={`ph_${idx}`} style={styles.fieldRow}>
                <View style={styles.fieldIcon}>
                  {idx === 0 ? (
                    <AppIcon
                      name="call"
                      size={22}
                      color={colors.onSurfaceVariant}
                    />
                  ) : null}
                </View>
                <Pressable
                  onPress={() => setCountryPickerIdx(idx)}
                  style={[
                    styles.countryBtn,
                    {
                      borderColor: colors.outline,
                      backgroundColor: colors.surfaceContainerLowest,
                    },
                  ]}>
                  <Text style={styles.flagText}>{country.flag}</Text>
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.onSurface, fontWeight: '600'},
                    ]}>
                    {country.dialCode}
                  </Text>
                  <AppIcon
                    name="expand_more"
                    size={16}
                    color={colors.onSurfaceVariant}
                  />
                </Pressable>
                <TextInput
                  value={p.value}
                  onChangeText={val => {
                    const next = [...phones];
                    next[idx] = {...next[idx], value: val};
                    setPhones(next);
                    if (val.startsWith('+')) {
                      const detected = detectCountryFromNumber(val);
                      const nextC = [...phoneCountries];
                      nextC[idx] = detected;
                      setPhoneCountries(nextC);
                    }
                  }}
                  placeholder="Phone"
                  placeholderTextColor={colors.onSurfaceVariant}
                  keyboardType="phone-pad"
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
                {phones.length > 1 ? (
                  <Pressable
                    onPress={() => {
                      setPhones(phones.filter((_, i) => i !== idx));
                      setPhoneCountries(
                        phoneCountries.filter((_, i) => i !== idx),
                      );
                    }}
                    style={styles.removeBtn}>
                    <AppIcon
                      name="close"
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <Pressable
            onPress={() => {
              setPhones([...phones, {value: '', type: 2, label: 'Mobile'}]);
              setPhoneCountries([...phoneCountries, COUNTRY_CODES[0]]);
            }}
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
              onFocus={() =>
                setTimeout(
                  () => scrollRef.current?.scrollToEnd({animated: true}),
                  180,
                )
              }
              onChangeText={setNotes}
            />
          </View>
        )}
      </ScrollView>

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
              onPress={() => setCallingCardOpen(false)}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: colors.primary,
              }}>
              <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
                Done
              </Text>
            </Pressable>
          </View>

          <View
            style={{
              flex: 1,
              marginVertical: 14,
              borderRadius: 28,
              backgroundColor: colors.surfaceContainerHigh,
              overflow: 'hidden',
              alignItems: 'center',
              paddingTop: 48,
            }}>
            {callingCardUri ? (
              <>
                <Image
                  source={{uri: callingCardUri}}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {backgroundColor: 'rgba(0,0,0,0.28)'},
                  ]}
                />
              </>
            ) : null}
            <Text
              style={[
                Typography.labelMedium,
                {color: callingCardUri ? '#FFFFFF' : colors.onSurfaceVariant},
              ]}>
              Incoming call
            </Text>
            <Text
              style={[
                Typography.headlineMedium,
                {
                  color: callingCardUri ? '#FFFFFF' : colors.onSurface,
                  marginTop: 6,
                  textAlign: 'center',
                  paddingHorizontal: 20,
                },
              ]}>
              {[givenName, familyName].filter(Boolean).join(' ') || 'Contact'}
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 14,
              paddingTop: 8,
            }}>
            <Pressable
              onPress={async () => {
                const picked = await ContactsBridge.pickContactPhoto();
                if (picked) {
                  setCallingCardUri(picked.uri);
                }
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderRadius: 20,
                backgroundColor: colors.secondaryContainer,
              }}>
              <AppIcon
                name="folder"
                size={18}
                color={colors.onSecondaryContainer}
              />
              <Text
                style={[
                  Typography.labelLarge,
                  {color: colors.onSecondaryContainer},
                ]}>
                Gallery
              </Text>
            </Pressable>
            {callingCardUri ? (
              <Pressable
                onPress={() => setCallingCardUri(null)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  borderRadius: 20,
                  backgroundColor: colors.errorContainer,
                }}>
                <AppIcon name="delete" size={18} color={colors.error} />
                <Text style={[Typography.labelLarge, {color: colors.error}]}>
                  Remove
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        visible={countryPickerIdx !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setCountryPickerIdx(null)}>
        <Pressable
          style={styles.pickerBackdrop}
          onPress={() => setCountryPickerIdx(null)}>
          <Pressable
            style={[
              styles.pickerSheet,
              {
                backgroundColor: colors.surfaceContainerHigh,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Select country
            </Text>
            <TextInput
              value={countrySearch}
              onChangeText={setCountrySearch}
              placeholder="Search country or code (+91)"
              placeholderTextColor={colors.onSurfaceVariant}
              style={[
                Typography.bodyLarge,
                styles.pickerSearch,
                {
                  color: colors.onSurface,
                  borderColor: colors.outline,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            <FlatList
              data={filteredCountries}
              keyExtractor={item => item.iso}
              keyboardShouldPersistTaps="handled"
              renderItem={({item}) => (
                <Pressable
                  onPress={() =>
                    countryPickerIdx !== null &&
                    handleSelectCountry(countryPickerIdx, item)
                  }
                  android_ripple={{color: colors.outlineVariant}}
                  style={styles.countryOption}>
                  <Text style={styles.flagOption}>{item.flag}</Text>
                  <Text
                    style={[
                      Typography.bodyLarge,
                      {color: colors.onSurface, flex: 1},
                    ]}>
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.primary, fontWeight: '600'},
                    ]}>
                    {item.dialCode}
                  </Text>
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const FieldInput: React.FC<{
  icon?: any;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  onFocus?: () => void;
  keyboardType?: any;
  multiline?: boolean;
  onRemove?: () => void;
}> = ({
  icon,
  placeholder,
  value,
  onChangeText,
  onFocus,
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
        onFocus={onFocus}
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
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
  countryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  flagText: {
    fontSize: 18,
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
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    height: '72%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xl,
  },
  pickerSearch: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: Spacing.md,
  },
  countryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 12,
    paddingHorizontal: Spacing.xs,
  },
  flagOption: {
    fontSize: 22,
  },
});
