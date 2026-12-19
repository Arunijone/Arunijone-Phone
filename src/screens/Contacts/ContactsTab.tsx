import React, {useMemo, useRef} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {ContactSummary} from '../../types';
import {foldAccents} from '../../utils/phoneUtils';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {SegmentedItem} from '../../components/common/SegmentedGroup';
import {EmptyState} from '../../components/common/EmptyState';
import {DialerBridge, SystemBridge} from '../../services/NativeBridges';

interface ContactsTabProps {
  query: string;
  onOpenContact: (contactId: string) => void;
  onCreateContact: () => void;
}

type ContactRow =
  | {kind: 'header'; key: string; letter: string}
  | {
      kind: 'item';
      key: string;
      contact: ContactSummary;
      phoneNumber?: string;
      index: number;
      count: number;
    };

function matchesQuery(c: ContactSummary, q: string): boolean {
  if (
    foldAccents(c.name).includes(q) ||
    c.otherNames.some(n => foldAccents(n).includes(q))
  ) {
    return true;
  }
  const digits = q.replace(/\D/g, '');
  return (
    digits.length >= 3 &&
    c.numbers.some(n => n.replace(/\D/g, '').includes(digits))
  );
}

export const ContactsTab: React.FC<ContactsTabProps> = ({
  query,
  onOpenContact,
  onCreateContact,
}) => {
  const {colors} = useTheme();
  const {contacts, isDefaultDialer, placeCall, refreshAll} = useApp();
  const listRef = useRef<FlatList<ContactRow>>(null);

  const q = foldAccents(query.trim());

  const {favorites, rows, sectionIndices} = useMemo(() => {
    const all = contacts || [];
    const favs = all.filter(c => c.starred);
    const filtered = q ? all.filter(c => matchesQuery(c, q)) : all;

    if (q) {
      const searchItems: Array<{contact: ContactSummary; phoneNumber?: string}> = [];
      for (const c of filtered) {
        if (c.numbers.length > 0) {
          for (const num of c.numbers) {
            searchItems.push({contact: c, phoneNumber: num});
          }
        } else {
          searchItems.push({contact: c});
        }
      }
      const built: ContactRow[] = [];
      if (searchItems.length > 0) {
        built.push({kind: 'header', key: 'h_search', letter: 'All contacts'});
        searchItems.forEach((entry, index) => {
          built.push({
            kind: 'item',
            key: `${entry.contact.id}_${index}`,
            contact: entry.contact,
            phoneNumber: entry.phoneNumber,
            index,
            count: searchItems.length,
          });
        });
      }
      return {favorites: favs, rows: built, sectionIndices: new Map<string, number>()};
    }

    const groups = new Map<string, ContactSummary[]>();
    for (const c of filtered) {
      const first = foldAccents(c.sortKey || c.name || '#')
        .trim()
        .charAt(0)
        .toUpperCase();
      const letter = /^[A-Z]$/.test(first) ? first : '#';
      const arr = groups.get(letter);
      if (arr) {
        arr.push(c);
      } else {
        groups.set(letter, [c]);
      }
    }

    const built: ContactRow[] = [];
    const indices = new Map<string, number>();
    groups.forEach((group, letter) => {
      indices.set(letter, built.length);
      built.push({kind: 'header', key: `h_${letter}`, letter});
      group.forEach((contact, index) => {
        built.push({
          kind: 'item',
          key: contact.id,
          contact,
          index,
          count: group.length,
        });
      });
    });

    return {favorites: favs, rows: built, sectionIndices: indices};
  }, [contacts, q]);

  if (contacts === null) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const letters = Array.from(sectionIndices.keys());

  const renderHeader = () => {
    if (q) {
      return null;
    }
    return (
      <View>
        {!isDefaultDialer ? (
          <View
            style={[
              styles.banner,
              {backgroundColor: colors.primaryContainer},
            ]}>
            <View style={styles.bannerTextCol}>
              <Text
                style={[
                  Typography.titleSmall,
                  {color: colors.onPrimaryContainer},
                ]}>
                Set as default phone app
              </Text>
              <Text
                style={[
                  Typography.bodySmall,
                  {color: colors.onPrimaryContainer, marginTop: 2},
                ]}>
                Handle calls, call history, and blocked numbers
              </Text>
            </View>
            <Pressable
              onPress={async () => {
                await DialerBridge.requestDefaultDialer();
                await refreshAll();
              }}
              style={[styles.bannerBtn, {backgroundColor: colors.primary}]}>
              <Text style={[Typography.labelMedium, {color: colors.onPrimary}]}>
                Set default
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={onCreateContact}
          android_ripple={{color: colors.outlineVariant}}
          style={[
            styles.createPillBtn,
            {backgroundColor: colors.secondaryContainer},
          ]}>
          <AppIcon
            name="person_add"
            size={20}
            color={colors.onSecondaryContainer}
          />
          <Text
            style={[
              Typography.labelLarge,
              {color: colors.onSecondaryContainer},
            ]}>
            Create new contact
          </Text>
        </Pressable>

        {favorites.length > 0 ? (
          <View style={styles.favSection}>
            <Text
              style={[
                Typography.titleSmall,
                styles.sectionLabel,
                {color: colors.onSurface},
              ]}>
              Favorites
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.favRow}>
              {favorites.map(fav => (
                <Pressable
                  key={fav.id}
                  onPress={() => onOpenContact(fav.id)}
                  style={styles.favItem}>
                  <ContactAvatar
                    name={fav.name}
                    photoUri={fav.photoUri}
                    seed={fav.name}
                    size={Dimensions.avatarLarge}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      Typography.bodyMedium,
                      styles.favName,
                      {color: colors.onSurface},
                    ]}>
                    {fav.name.split(' ')[0]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {contacts.length > 0 ? (
          <Text
            style={[
              Typography.titleSmall,
              styles.sectionLabel,
              {color: colors.onSurface, marginTop: Spacing.sm},
            ]}>
            All · {contacts.length}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.flexFill}>
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={item => item.key}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          q ? (
            <EmptyState
              icon="person_search"
              title="No results"
              body={`No contacts matching "${query.trim()}"`}
            />
          ) : (
            <EmptyState
              icon="person_search"
              title="No contacts"
              body="Contacts you add will appear here."
            />
          )
        }
        contentContainerStyle={styles.listContent}
        renderItem={({item}) => {
          if (item.kind === 'header') {
            return (
              <Text
                style={[
                  Typography.labelLarge,
                  styles.letterHeader,
                  {color: colors.primary},
                ]}>
                {item.letter}
              </Text>
            );
          }

          const {contact, phoneNumber, index, count} = item;
          const displayNum = phoneNumber || contact.numbers[0] || '';
          const nameLower = contact.name.toLowerCase();
          const matchIdx = q ? nameLower.indexOf(q.toLowerCase()) : -1;
          return (
            <View style={styles.entryPad}>
              <SegmentedItem
                index={index}
                count={count}
                onPress={() => onOpenContact(contact.id)}>
                <View style={styles.contactRow}>
                  <ContactAvatar
                    name={contact.name}
                    photoUri={contact.photoUri}
                    seed={contact.name}
                    size={Dimensions.avatarSmall}
                  />
                  <View style={styles.contactTextCol}>
                    {matchIdx >= 0 ? (
                      <Text
                        numberOfLines={1}
                        style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                        {contact.name.slice(0, matchIdx)}
                        <Text style={{color: colors.primary, fontWeight: '600'}}>
                          {contact.name.slice(matchIdx, matchIdx + q.length)}
                        </Text>
                        {contact.name.slice(matchIdx + q.length)}
                      </Text>
                    ) : (
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodyLarge,
                          {color: colors.onSurface},
                        ]}>
                        {contact.name}
                      </Text>
                    )}
                    {displayNum ? (
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        {q ? `Phone ${displayNum}` : displayNum}
                      </Text>
                    ) : null}
                  </View>
                  {displayNum ? (
                    <Pressable
                      onPress={() => placeCall(displayNum, undefined, contact.id)}
                      android_ripple={{
                        color: colors.outlineVariant,
                        borderless: true,
                      }}
                      style={styles.callBtn}
                      accessibilityLabel={`Call ${contact.name}`}>
                      <AppIcon name="call" size={20} color={colors.primary} />
                    </Pressable>
                  ) : null}
                </View>
              </SegmentedItem>
            </View>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    borderRadius: 20,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  createPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    paddingVertical: 13,
    borderRadius: 24,
    gap: Spacing.sm,
  },
  favSection: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  sectionLabel: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  favRow: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xl,
    paddingVertical: Spacing.xs,
  },
  favItem: {
    alignItems: 'center',
    width: 68,
  },
  favName: {
    marginTop: 6,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: 112,
  },
  letterHeader: {
    paddingLeft: Spacing.xxl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  entryPad: {
    paddingHorizontal: Spacing.lg,
    marginBottom: 2,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    gap: Spacing.lg,
  },
  contactTextCol: {
    flex: 1,
    gap: 1,
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fastScroller: {
    position: 'absolute',
    right: 2,
    top: 16,
    bottom: 96,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  fastLetterBtn: {
    paddingVertical: 1,
    paddingHorizontal: 4,
  },
});
