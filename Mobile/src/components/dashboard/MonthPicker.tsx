import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import { COLORS, SPACING, RADIUS } from '@/src/constants/theme';

interface MonthPickerProps {
  year: number;
  month: number;
  onChangeYear: (year: number) => void;
  onChangeMonth: (month: number) => void;
}

const MONTHS = [
  { label: 'All (Year to Date)', value: 0 },
  { label: 'January', value: 1 },
  { label: 'February', value: 2 },
  { label: 'March', value: 3 },
  { label: 'April', value: 4 },
  { label: 'May', value: 5 },
  { label: 'June', value: 6 },
  { label: 'July', value: 7 },
  { label: 'August', value: 8 },
  { label: 'September', value: 9 },
  { label: 'October', value: 10 },
  { label: 'November', value: 11 },
  { label: 'December', value: 12 },
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: currentYear - 2023 }, (_, i) => ({
  label: String(2024 + i),
  value: 2024 + i,
}));

export default function MonthPicker({ year, month, onChangeYear, onChangeMonth }: MonthPickerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.pickerRow}>
        <View style={styles.pickerItem}>
          <Text style={styles.label}>Month</Text>
          {/* @ts-ignore: React 17/18 type mismatch for Dropdown */}
          <Dropdown
            data={MONTHS}
            labelField="label"
            valueField="value"
            value={month}
            onChange={(item) => onChangeMonth(item.value)}
            style={styles.dropdown}
            selectedTextStyle={styles.selectedText}
            placeholderStyle={styles.placeholderText}
            placeholder="Month"
          />
        </View>
        <View style={styles.pickerItem}>
          <Text style={styles.label}>Year</Text>
          {/* @ts-ignore: React 17/18 type mismatch for Dropdown */}
          <Dropdown
            data={YEARS}
            labelField="label"
            valueField="value"
            value={year}
            onChange={(item) => onChangeYear(item.value)}
            style={styles.dropdown}
            selectedTextStyle={styles.selectedText}
            placeholderStyle={styles.placeholderText}
            placeholder="Year"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  pickerItem: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  dropdown: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectedText: {
    fontSize: 15,
    color: COLORS.text,
  },
  placeholderText: {
    fontSize: 15,
    color: COLORS.textMuted,
  },
});