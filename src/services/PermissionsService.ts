import {Permission, PermissionsAndroid, Platform} from 'react-native';

export async function hasContactsPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const read = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
  );
  const write = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
  );
  return read && write;
}

export async function requestContactsPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const perms: Permission[] = [
    PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
    PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
  ];
  if (Number(Platform.Version) >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
    perms.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  }
  const results = await PermissionsAndroid.requestMultiple(perms);
  return (
    results[PermissionsAndroid.PERMISSIONS.READ_CONTACTS] ===
      PermissionsAndroid.RESULTS.GRANTED &&
    results[PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS] ===
      PermissionsAndroid.RESULTS.GRANTED
  );
}

export async function hasCallLogPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
}

export async function requestCallLogPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const res = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
  );
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

export async function requestCallPhonePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const res = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CALL_PHONE,
  );
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

export async function requestRecordAudioPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const res = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  return res === PermissionsAndroid.RESULTS.GRANTED;
}
