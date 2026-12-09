import { useUser } from "@clerk/expo";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Brand } from "@/constants/theme";
import { useFavorites } from "@/hooks/use-favorites";
import { errorMessage } from "@/lib/clerk-error";

// Perfil > Editar: nome (Clerk), troca de senha e exclusão da conta.
export default function EditProfileScreen() {
  const { user } = useUser();
  const { reset } = useFavorites();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState<"name" | "password" | "delete" | null>(null);

  if (!user) return null;

  const nameChanged =
    firstName.trim() !== (user.firstName ?? "") ||
    lastName.trim() !== (user.lastName ?? "");

  const saveName = async () => {
    if (!firstName.trim()) return Alert.alert("Informe seu nome");
    setBusy("name");
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      router.back();
    } catch (e) {
      Alert.alert("Não foi possível salvar", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async () => {
    if (newPassword !== confirmPassword)
      return Alert.alert("As senhas não coincidem");
    setBusy("password");
    try {
      await user.updatePassword({
        currentPassword,
        newPassword,
        signOutOfOtherSessions: true,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Alert.alert(
        "Senha alterada",
        "Outros aparelhos conectados foram desconectados.",
      );
    } catch (e) {
      Alert.alert("Não foi possível alterar a senha", errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    setBusy("delete");
    try {
      await user.delete(); // encerra a sessão; o _layout manda para o login
      reset();
    } catch (e) {
      Alert.alert("Não foi possível excluir a conta", errorMessage(e));
      setBusy(null);
    }
  };

  const confirmDelete = () =>
    Alert.alert(
      "Excluir conta",
      "Sua conta e seus favoritos serão apagados. Essa ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Excluir", style: "destructive", onPress: deleteAccount },
      ],
    );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.section}>Dados pessoais</Text>
      <View style={styles.card}>
        <Input
          label="Nome"
          value={firstName}
          onChangeText={setFirstName}
          autoComplete="given-name"
        />
        <Input
          label="Sobrenome"
          value={lastName}
          onChangeText={setLastName}
          autoComplete="family-name"
        />
        <Input
          label="E-mail"
          value={user.primaryEmailAddress?.emailAddress ?? ""}
          editable={false}
          style={styles.readOnly}
        />
        <Button
          title={busy === "name" ? "Salvando…" : "Salvar alterações"}
          onPress={saveName}
          disabled={!nameChanged || busy !== null}
          style={!nameChanged && styles.disabled}
        />
      </View>

      {user.passwordEnabled && (
        <>
          <Text style={styles.section}>Alterar senha</Text>
          <View style={styles.card}>
            <Input
              label="Senha atual"
              secure
              value={currentPassword}
              onChangeText={setCurrentPassword}
              autoComplete="current-password"
            />
            <Input
              label="Nova senha"
              secure
              value={newPassword}
              onChangeText={setNewPassword}
              autoComplete="new-password"
            />
            <Input
              label="Confirmar nova senha"
              secure
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              autoComplete="new-password"
            />
            <Button
              title={busy === "password" ? "Alterando…" : "Alterar senha"}
              variant="secondary"
              onPress={savePassword}
              disabled={!currentPassword || !newPassword || busy !== null}
            />
          </View>
        </>
      )}

      {user.deleteSelfEnabled && (
        <Button
          title={busy === "delete" ? "Excluindo…" : "Excluir conta"}
          variant="danger"
          icon={{ ios: "trash", android: "delete", web: "delete" }}
          onPress={confirmDelete}
          disabled={busy !== null}
          style={styles.delete}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { padding: 20, gap: 12, paddingBottom: 48 },
  section: {
    fontSize: 13,
    fontWeight: "800",
    color: Brand.textMuted,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  readOnly: { color: Brand.textMuted },
  disabled: { opacity: 0.5 },
  delete: { marginTop: 16 },
});
