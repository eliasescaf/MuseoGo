import { Stack, Slot } from "expo-router";
import Toast from "react-native-toast-message";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {View} from "react-native";
import { useEffect } from "react";
import { useFonts } from "expo-font";
import { Fredoka_600SemiBold, Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Nunito_400Regular, Nunito_700Bold, Nunito_900Black } from "@expo-google-fonts/nunito";
import { StatusBar } from "expo-status-bar";
import "../global.css";
import { useAdminStore } from "../store/useAdminStore";
import { useVisitanteStore } from "../store/useVisitanteStore";

export default function RootLayout() {
  // Fuentes propias (antes solo estaban declaradas en tailwind.config.js pero
  // nunca se cargaban: se veía Roboto) y barra de estado oscura sobre fondos claros
  const [fontsLoaded] = useFonts({
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_400Regular,
    Nunito_700Bold,
    Nunito_900Black,
  });

  // Recupera los JWT guardados en SecureStore (persistencia entre reinicios)
  useEffect(() => {
    void useAdminStore.getState().hidratarToken();
    void useVisitanteStore.getState().hidratarToken();
  }, []);

  if (!fontsLoaded) return null;

  return (
    // <Stack screenOptions={{ headerShown: false }}>
    //   <Stack.Screen name="index" />
    // </Stack>
    // Necesario para que los gestos (zoom de accesibilidad) funcionen
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <StatusBar style="dark" />
        {/* El Slot renderiza tus pantallas normales; el zoom (accesibilidad)
            se aplica dentro de cada pantalla, no acá, para no escalar
            con el hidratado de fuentes */}
        <Slot />
        {/* El Toast va al final para que quede por encima de todo */}
        <Toast />
      </View>
    </GestureHandlerRootView>
  );
}
