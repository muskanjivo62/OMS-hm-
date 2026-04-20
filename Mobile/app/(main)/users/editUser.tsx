import React, { useState, useEffect } from "react";
import { View, StyleSheet, Text, ScrollView, Alert } from "react-native";
import {
  TextInput,
  Button,
  Surface,
  HelperText,
} from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, SPACING, RADIUS, GRADIENTS } from "@/src/constants/theme";
import {
  masterService,
  State,
  Company,
  MainGroup,
  UserRole,
} from "@/src/services/master.service";
import MultiSelectDropdown from "@/src/components/common/MultiSelectDropdown";
import Dropdown from "@/src/components/common/DropdownProps";
import { userService } from "@/src/services/user.service";
import { router, useLocalSearchParams } from "expo-router";
import StateWrapper from "@/src/components/common/StateWrapper";

export default function EditUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    password: "", // Password empty rakhange taaki existing hash override na howe
    email: "",
    phone: "",
    role: "",
    companies: null as number | null, // Single
    mainGroup: [] as number[], // Multi
    state: [] as number[], // Multi
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Master data
  const [states, setStates] = useState<State[]>();
  const [companies, setCompanies] = useState<Company[]>();
  const [mainGroups, setMainGroups] = useState<MainGroup[]>();
  const [roles, setRoles] = useState<UserRole[]>([]);

  const updateField = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: "" });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Required fields
    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.username.trim()) newErrors.username = "Username is required";

    // Password is optional in edit, but if provided, validate length
    if (formData.password && formData.password.trim().length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    if (!formData.role) newErrors.role = "Role is required";
    if (!formData.companies) newErrors.company = "Company is required";

    if (formData.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = "Enter a valid email address";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);

    try {
      const userData: any = {
        name: formData.name,
        username: formData.username,
        email: formData.email || "",
        phone: formData.phone || "",
        role: formData.role,
        company: formData.companies,
        main_groups: formData.mainGroup,
        states: formData.state,
      };

      // Agar nawa password fill kita hai, taan hi payload vich bhejo
      if (formData.password.trim()) {
        userData.password = formData.password;
      }

      // Using an updateUser function which should be defined in your userService
      const response = await userService.updateUser(id, userData);

      if (response?.success) {
        Alert.alert("Success", "User updated successfully!", [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]);
      } else {
        const errorMsg = response?.errors
          ? Object.values(response.errors).flat().join("\n")
          : response?.message || "Failed to update user";
        Alert.alert("Error", errorMsg);
      }
    } catch (error) {
      console.log("Update user error:", error);
      Alert.alert("Error", "Failed to update user. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchInitialData();
    }
  }, [id]);

  const fetchInitialData = async () => {
    try {
      setDataLoading(true);
      setError(null);
      
      // Fetching master data & user details concurrently
      const [statesData, companiesData, mainGroupsData, rolesData, userRes] =
        await Promise.all([
          masterService.getStates(),
          masterService.getCompanies(),
          masterService.getMainGroups(),
          masterService.getRoles(),
          userService.getUserById(id), // User details API call
        ]);
      
      setStates(statesData);
      setCompanies(companiesData);
      setMainGroups(mainGroupsData);
      setRoles(rolesData);

      if (userRes?.success && userRes?.data) {
        const user = userRes.data;
        
        // Find matching role ID if API returns string name
        let roleId = "";
        if (user.role && typeof user.role === "string") {
          const foundRole = rolesData.find((r: any) => r.name.toLowerCase() === user.role.toLowerCase());
          if (foundRole) roleId = foundRole.id.toString();
        } else if (user.role_id) {
          roleId = user.role_id.toString();
        }

        setFormData({
          name: user.name || "",
          username: user.username || "",
          password: "", // Default empty rakhna hai
          email: user.email || "",
          phone: user.phone || "",
          role: roleId,
          companies: user.company?.id || null,
          mainGroup: user.main_groups?.map((g: any) => g.id) || (user.main_group ? [user.main_group.id] : []),
          state: user.states?.map((s: any) => s.id) || (user.state ? [user.state.id] : []),
        });
      }
    } catch (error) {
      console.log("Error fetching initial data:", error);
      setError("Failed to load form data. Please try again.");
    } finally {
      setDataLoading(false);
    }
  };

  const stateOptions = (states || []).map((s) => ({ label: s.name, value: s.id }));
  const companyOptions = (companies || []).map((c) => ({ label: c.name, value: c.id }));
  const mainGroupOptions = (mainGroups || []).map((g) => ({ label: g.name, value: g.id }));

  return (
    <StateWrapper loading={dataLoading} error={error} onRetry={fetchInitialData}>
      <View style={styles.container}>
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Surface style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIndicator} />
              <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                value={formData.name}
                onChangeText={(text) => updateField("name", text)}
                mode="outlined"
                placeholder="Enter full name"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={COLORS.border}
                activeOutlineColor={COLORS.primary}
                left={<TextInput.Icon icon="account-outline" color={COLORS.textSecondary} />}
                error={!!errors.name}
              />
              {errors.name ? <HelperText type="error" visible={true}>{errors.name}</HelperText> : null}
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                value={formData.email}
                onChangeText={(text) => updateField("email", text)}
                mode="outlined"
                placeholder="Enter email address"
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={COLORS.border}
                activeOutlineColor={COLORS.primary}
                left={<TextInput.Icon icon="email-outline" color={COLORS.textSecondary} />}
                error={!!errors.email}
              />
              {errors.email ? <HelperText type="error" visible={true}>{errors.email}</HelperText> : null}
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                value={formData.phone}
                onChangeText={(text) => {
                  const numericText = text.replace(/[^0-9]/g, "");
                  if (numericText.length <= 10) updateField("phone", numericText);
                }}
                mode="outlined"
                placeholder="Enter phone number"
                keyboardType="phone-pad"
                maxLength={10}
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={COLORS.border}
                activeOutlineColor={COLORS.primary}
                left={<TextInput.Icon icon="phone-outline" color={COLORS.textSecondary} />}
              />
            </View>
          </Surface>

          <Surface style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIndicator} />
              <Text style={styles.sectionTitle}>LOGIN CREDENTIALS</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Username *</Text>
              <TextInput
                value={formData.username}
                onChangeText={(text) => updateField("username", text)}
                mode="outlined"
                placeholder="Enter username"
                autoCapitalize="none"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={COLORS.border}
                activeOutlineColor={COLORS.primary}
                left={<TextInput.Icon icon="at" color={COLORS.textSecondary} />}
                error={!!errors.username}
              />
              <HelperText type="error" visible={!!errors.username}>{errors.username}</HelperText>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Password (Leave empty to keep existing)</Text>
              <TextInput
                value={formData.password}
                onChangeText={(text) => updateField("password", text)}
                mode="outlined"
                placeholder="Enter new password"
                secureTextEntry={!showPassword}
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={COLORS.border}
                activeOutlineColor={COLORS.primary}
                left={<TextInput.Icon icon="lock-outline" color={COLORS.textSecondary} />}
                right={<TextInput.Icon icon={showPassword ? "eye-off-outline" : "eye-outline"} color={COLORS.textSecondary} onPress={() => setShowPassword(!showPassword)} />}
                error={!!errors.password}
              />
              <HelperText type="error" visible={!!errors.password}>{errors.password}</HelperText>
            </View>
          </Surface>

          <Surface style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIndicator} />
              <Text style={styles.sectionTitle}>ORGANIZATION</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Role *</Text>
              <View style={styles.selectRow}>
                {roles.map((role) => {
                  const selected = formData.role === role.id.toString();
                  return (
                    <Button
                      key={role.id}
                      mode={selected ? "contained" : "outlined"}
                      onPress={() => updateField("role", role.id.toString())}
                      style={[styles.selectButton, selected && styles.selectButtonActive]}
                      labelStyle={[styles.selectButtonLabel, selected && styles.selectButtonLabelActive]}
                      buttonColor={selected ? COLORS.primary : "transparent"}
                    >
                      {role.name.charAt(0).toUpperCase() + role.name.slice(1)}
                    </Button>
                  );
                })}
              </View>
              <HelperText type="error" visible={!!errors.role}>{errors.role}</HelperText>
            </View>

            <View style={styles.field}>
              <Dropdown
                label="Company"
                data={companyOptions}
                value={formData.companies}
                onChange={(value) => updateField("companies", value)}
                placeholder="Select company..."
                error={errors.company}
                required
                searchable={false}
                icon="business-outline"
              />
            </View>

            <View style={styles.field}>
              <MultiSelectDropdown
                label="Main Group"
                data={mainGroupOptions}
                values={formData.mainGroup}
                onChange={(values: any) => updateField("mainGroup", values)}
                placeholder="Select main groups..."
                icon="people-outline"
              />
            </View>

            <View style={styles.field}>
              <MultiSelectDropdown
                label="State"
                data={stateOptions}
                values={formData.state}
                onChange={(values: any) => updateField("state", values)}
                placeholder="Select states..."
                icon="location-outline"
              />
            </View>
          </Surface>

          <View style={{ height: 100 }} />
        </ScrollView>

        <View style={styles.bottomBar}>
          <LinearGradient colors={GRADIENTS.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnSubmitGradient}>
            <Button mode="contained" onPress={handleSubmit} loading={loading} disabled={loading} style={styles.btnSubmit} labelStyle={styles.btnSubmitLabel} buttonColor="transparent">
              {loading ? "Updating..." : "Update User"}
            </Button>
          </LinearGradient>
        </View>
      </View>
    </StateWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollView: { flex: 1 },
  scrollContent: { padding: SPACING.lg },
  section: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.lg, marginBottom: SPACING.md, borderWidth: 1, borderColor: COLORS.borderLight, elevation: 2 },
  sectionHeader: { flexDirection: "row", alignItems: "center", marginBottom: SPACING.lg },
  sectionIndicator: { width: 2, height: 16, backgroundColor: COLORS.primary, borderRadius: 2, marginRight: SPACING.sm },
  sectionTitle: { fontSize: 11, fontWeight: "600", color: COLORS.primaryDark, letterSpacing: 1 },
  field: { marginBottom: SPACING.sm },
  fieldLabel: { fontSize: 12, fontWeight: "500", color: COLORS.textSecondary, marginBottom: SPACING.sm },
  input: { backgroundColor: COLORS.inputBackground, fontSize: 14 },
  inputOutline: { borderRadius: RADIUS.md, borderWidth: 1.5, color: COLORS.black },
  selectRow: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  selectButton: { borderRadius: RADIUS.md, borderColor: COLORS.border },
  selectButtonActive: { borderColor: COLORS.primary },
  selectButtonLabel: { fontSize: 12, color: COLORS.textSecondary },
  selectButtonLabelActive: { color: COLORS.textLight },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: COLORS.surface, padding: SPACING.md, paddingBottom: SPACING.xl, flexDirection: "row", gap: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.borderLight, shadowColor: COLORS.primaryDark, shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.1, shadowRadius: 30, elevation: 10 },
  btnSubmitGradient: { flex: 1, borderRadius: RADIUS.md },
  btnSubmit: { borderRadius: RADIUS.md },
  btnSubmitLabel: { color: COLORS.textLight, fontWeight: "600" },
});