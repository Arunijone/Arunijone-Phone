import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Spacing, Typography, useTheme} from '../../theme';
import {requestContactsPermissions} from '../../services/PermissionsService';
import {SystemBridge} from '../../services/NativeBridges';
import {useApp} from '../../context/AppContext';

export const PermissionGateScreen: React.FC = () => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {refreshAll} = useApp();
  const [denials, setDenials] = useState(0);

  const handleAllow = async () => {
    const granted = await requestContactsPermissions();
    if (granted) {
      await refreshAll();
    } else {
      setDenials(d => d + 1);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}>
      <View
        style={[
          styles.circle,
          {backgroundColor: colors.primaryContainer},
        ]}>
        <AppIcon name="contacts" size={52} color={colors.onPrimaryContainer} />
      </View>

      <Text
        style={[
          Typography.headlineSmall,
          styles.title,
          {color: colors.onSurface},
        ]}>
        Contacts access
      </Text>

      <Text
        style={[
          Typography.bodyLarge,
          styles.body,
          {color: colors.onSurfaceVariant},
        ]}>
        Phone needs access to your contacts so you can view, search, and call
        the people you know.
      </Text>

      <View style={[styles.btnWrap, {backgroundColor: colors.primary}]}>
        <Pressable
          onPress={handleAllow}
          android_ripple={{color: colors.primaryContainer}}
          style={styles.btn}>
          <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
            Allow access
          </Text>
        </Pressable>
      </View>

      {denials >= 2 ? (
        <Pressable
          onPress={() => SystemBridge.openAppSettings()}
          android_ripple={{color: colors.outlineVariant}}
          style={styles.textBtn}>
          <Text style={[Typography.labelLarge, {color: colors.primary}]}>
            Open settings
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
  },
  circle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: {
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  body: {
    textAlign: 'center',
    marginBottom: Spacing.xxl,
  },
  btnWrap: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  btn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  textBtn: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
  },
});
