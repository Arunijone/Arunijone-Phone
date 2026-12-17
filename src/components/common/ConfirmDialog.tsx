import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon, IconName, Spacing, Typography, useTheme} from '../../theme';

interface ConfirmDialogProps {
  visible: boolean;
  icon?: IconName;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  icon,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onDismiss,
}) => {
  const {colors} = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable
          style={[
            styles.dialog,
            {backgroundColor: colors.surfaceContainerHigh},
          ]}
          onPress={e => e.stopPropagation()}>
          {icon ? (
            <View style={styles.iconRow}>
              <AppIcon name={icon} size={24} color={colors.secondary} />
            </View>
          ) : null}
          <Text
            style={[
              Typography.headlineSmall,
              {
                color: colors.onSurface,
                textAlign: icon ? 'center' : 'left',
                marginBottom: Spacing.md,
              },
            ]}>
            {title}
          </Text>
          <Text
            style={[
              Typography.bodyMedium,
              {color: colors.onSurfaceVariant, marginBottom: Spacing.xl},
            ]}>
            {body}
          </Text>
          <View style={styles.actions}>
            <Pressable
              onPress={onDismiss}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.textBtn}>
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                {cancelLabel}
              </Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.textBtn}>
              <Text
                style={[
                  Typography.labelLarge,
                  {color: destructive ? colors.error : colors.primary},
                ]}>
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export interface ChoiceOption<T> {
  value: T;
  label: string;
}

interface ChoiceDialogProps<T> {
  visible: boolean;
  title: string;
  options: ChoiceOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onDismiss: () => void;
}

export function ChoiceDialog<T>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onDismiss,
}: ChoiceDialogProps<T>) {
  const {colors} = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable
          style={[
            styles.dialog,
            {backgroundColor: colors.surfaceContainerHigh},
          ]}
          onPress={e => e.stopPropagation()}>
          <Text
            style={[
              Typography.headlineSmall,
              {color: colors.onSurface, marginBottom: Spacing.md},
            ]}>
            {title}
          </Text>
          <View style={styles.choiceList}>
            {options.map((opt, idx) => {
              const isSelected = opt.value === selected;
              return (
                <Pressable
                  key={idx}
                  onPress={() => {
                    onSelect(opt.value);
                    onDismiss();
                  }}
                  android_ripple={{color: colors.outlineVariant}}
                  style={styles.choiceRow}>
                  <View
                    style={[
                      styles.radioOuter,
                      {
                        borderColor: isSelected
                          ? colors.primary
                          : colors.onSurfaceVariant,
                      },
                    ]}>
                    {isSelected ? (
                      <View
                        style={[
                          styles.radioInner,
                          {backgroundColor: colors.primary},
                        ]}
                      />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      Typography.bodyLarge,
                      {color: colors.onSurface, flex: 1},
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.actions}>
            <Pressable
              onPress={onDismiss}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.textBtn}>
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    padding: Spacing.xl,
  },
  iconRow: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  textBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 20,
  },
  choiceList: {
    marginVertical: Spacing.xs,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.xs,
    borderRadius: 12,
    gap: Spacing.lg,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
