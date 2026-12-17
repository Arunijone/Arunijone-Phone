import React, {useEffect, useRef, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AppIcon, Spacing, Typography, useTheme} from '../theme';
import {useApp} from '../context/AppContext';
import {callEventEmitter} from '../services/NativeBridges';
import {PermissionGateScreen} from '../screens/PermissionGate/PermissionGateScreen';
import {HomeScreen} from '../screens/Home/HomeScreen';
import {DialerScreen} from '../screens/Keypad/DialerScreen';
import {DetailScreen} from '../screens/ContactDetails/DetailScreen';
import {NumberScreen} from '../screens/NumberDetails/NumberScreen';
import {EditScreen} from '../screens/ContactEdit/EditScreen';
import {SettingsScreen} from '../screens/Settings/SettingsScreen';
import {BlockedNumbersScreen} from '../screens/BlockedNumbers/BlockedNumbersScreen';
import {InCallScreen} from '../screens/InCall/InCallScreen';

export type RootStackParamList = {
  Home: {initialTab?: 'recents' | 'contacts'} | undefined;
  Dialpad: {initialNumber?: string} | undefined;
  Detail: {contactId: string};
  Number: {number: string};
  Edit: {contactId?: string; initialPhone?: string} | undefined;
  Settings: undefined;
  Blocked: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const {colors} = useTheme();
  const {
    hasContactsAccess,
    activeCalls,
    simAccounts,
    simPickerNumber,
    dismissSimPicker,
    placeCall,
  } = useApp();

  const navigationRef = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const [inCallMinimized, setInCallMinimized] = useState(false);
  const prevCallCount = useRef(0);

  useEffect(() => {
    if (activeCalls.length === 0) {
      setInCallMinimized(false);
    } else if (activeCalls.length > prevCallCount.current) {
      setInCallMinimized(false);
    }
    prevCallCount.current = activeCalls.length;
  }, [activeCalls.length]);

  useEffect(() => {
    if (!callEventEmitter) {
      return;
    }
    const sub = callEventEmitter.addListener(
      'onDialRequest',
      (number: any) => {
        if (navigationRef.current?.isReady()) {
          navigationRef.current.navigate('Dialpad', {initialNumber: String(number || '')});
        }
      },
    );
    return () => sub.remove();
  }, []);

  if (!hasContactsAccess) {
    return <PermissionGateScreen />;
  }

  return (
    <View style={[styles.flex, {backgroundColor: colors.surface}]}>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: {backgroundColor: colors.surface},
          }}>
          <Stack.Screen name="Home">
            {({navigation, route}) => (
              <HomeScreen
                initialTab={route.params?.initialTab}
                onOpenContact={id =>
                  navigation.navigate('Detail', {contactId: id})
                }
                onCreateContact={phone =>
                  navigation.navigate('Edit', {initialPhone: phone})
                }
                onOpenDialpad={() => navigation.navigate('Dialpad')}
                onOpenSettings={() => navigation.navigate('Settings')}
                onOpenNumber={num =>
                  navigation.navigate('Number', {number: num})
                }
              />
            )}
          </Stack.Screen>

          <Stack.Screen
            name="Dialpad"
            options={{animation: 'slide_from_bottom'}}>
            {({navigation, route}) => (
              <DialerScreen
                initialNumber={route.params?.initialNumber}
                onBack={() => navigation.goBack()}
                onGoContacts={() =>
                  navigation.navigate('Home', {initialTab: 'contacts'})
                }
                onAddContact={phone =>
                  navigation.navigate('Edit', {initialPhone: phone})
                }
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Detail">
            {({navigation, route}) => (
              <DetailScreen
                contactId={route.params.contactId}
                onBack={() => navigation.goBack()}
                onEdit={id => navigation.navigate('Edit', {contactId: id})}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Number">
            {({navigation, route}) => (
              <NumberScreen
                number={route.params.number}
                onBack={() => navigation.goBack()}
                onAddContact={phone =>
                  navigation.navigate('Edit', {initialPhone: phone})
                }
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Edit">
            {({navigation, route}) => (
              <EditScreen
                contactId={route.params?.contactId}
                initialPhone={route.params?.initialPhone}
                onClose={() => navigation.goBack()}
                onSaved={savedId =>
                  navigation.replace('Detail', {contactId: savedId})
                }
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Settings">
            {({navigation}) => (
              <SettingsScreen
                onBack={() => navigation.goBack()}
                onBlockedNumbers={() => navigation.navigate('Blocked')}
              />
            )}
          </Stack.Screen>

          <Stack.Screen name="Blocked">
            {({navigation}) => (
              <BlockedNumbersScreen onBack={() => navigation.goBack()} />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>

      {activeCalls.length > 0 && inCallMinimized ? (
        <Pressable
          onPress={() => setInCallMinimized(false)}
          style={[
            styles.returnCallBar,
            {
              paddingTop: insets.top + 8,
              backgroundColor: colors.callGreen,
            },
          ]}>
          <AppIcon name="call" size={16} color={colors.onCallGreen} />
          <Text style={[Typography.labelLarge, {color: colors.onCallGreen}]}>
            Ongoing call · Tap to return
          </Text>
        </Pressable>
      ) : null}

      {activeCalls.length > 0 && !inCallMinimized ? (
        <View style={StyleSheet.absoluteFill}>
          <InCallScreen
            onAddCallPress={() => {
              setInCallMinimized(true);
              if (navigationRef.current?.isReady()) {
                navigationRef.current.navigate('Dialpad');
              }
            }}
          />
        </View>
      ) : null}

      <Modal
        visible={simPickerNumber !== null}
        transparent
        animationType="fade"
        onRequestClose={dismissSimPicker}>
        <Pressable style={styles.backdrop} onPress={dismissSimPicker}>
          <Pressable
            style={[
              styles.simDialog,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.headlineSmall,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Choose SIM
            </Text>
            {simAccounts.map(sim => (
              <Pressable
                key={sim.id}
                onPress={() => {
                  const num = simPickerNumber;
                  dismissSimPicker();
                  if (num) {
                    placeCall(num, sim.id);
                  }
                }}
                android_ripple={{color: colors.outlineVariant}}
                style={styles.simRow}>
                <AppIcon name="sim_card" size={22} color={colors.primary} />
                <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                  SIM {sim.slotIndex + 1} · {sim.label}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  simDialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 28,
    padding: Spacing.xl,
  },
  simRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: 14,
  },
  returnCallBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 6,
  },
});
