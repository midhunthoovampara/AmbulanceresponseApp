import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import theme from '../styles/theme';

interface AppHeaderProps {
  title?: string;
  onClose?: () => void;
  logoSource?: any;
}

const AppHeader: React.FC<AppHeaderProps> = ({ title, onClose, logoSource }) => {
  // Try to load a local asset at runtime if present. This lets you drop
  // assets/icon.png into the project and the header will use it automatically.
  let runtimeLogo: any = undefined;
  try {
    // Metro/bundler will fail require at runtime if file not present; wrap in try/catch
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    runtimeLogo = require('../assets/icon.png');
  } catch (e) {
    runtimeLogo = undefined;
  }

  const source = logoSource || runtimeLogo;

  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {source ? (
          <Image source={source} style={styles.logo} resizeMode="contain" />
        ) : (
          <View style={styles.logoPlaceholder} />
        )}
        {title ? <Text style={styles.title}>{title}</Text> : null}
      </View>

      {onClose ? (
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: theme.colors.background,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 40,
    height: 40,
    marginRight: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  logoPlaceholder: {
    width: 40,
    height: 40,
    marginRight: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: '#f0f0f0',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  closeText: { fontSize: 18, color: theme.colors.muted },
});

export default AppHeader;
