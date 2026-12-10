import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Zoomable from "../components/Zoomable";
import { useVisitanteStore } from "../store/useVisitanteStore";

export default function IndexScreen() {
  const router = useRouter();
  const aliasGuardado = useVisitanteStore((s) => s.alias);

  return (
    <Zoomable>
    <View className="flex-1 bg-sky-50 pt-12">

      <View className="px-8 mb-4">
        <Text className="text-5xl font-nunito text-blue-500 tracking-tighter">
          MuseoGo
        </Text>
        <Text className="text-xl font-bold text-slate-500">Explorá jugando</Text>
      </View>

      <View className=" flex-1 mt-8 pb-12 px-8 justify-around">

        <View className="items-center mb-10">
          <View className="bg-emerald-100 rounded-full mb-3 px-4 py-1.5 border border-emerald-200 flex-row items-center gap-2">
            <FontAwesome6 name="trophy" size={8} color="black" />
            <Text className="text-xs text-emerald-700 tracking-widest">Misiones y descubrimientos</Text>
          </View>
          <Text className="text-2xl text-center text-slate-700 font-black mb-6">
            ¡Empezá tu propia aventura!
          </Text>
          <Text className="text-gray-400 text-center font-semibold">
            Generá salas para jugar con un equipo o realizá misiones en solitario.
          </Text>
        </View>

        <View className="gap-4 mb-8 w-full">

          {aliasGuardado && (
            <Pressable
              onPress={() => router.push("/(visitante)/caminos")}
              className="flex-row min-h-[64px] items-center gap-4 rounded-3xl bg-emerald-600 px-5 py-4 shadow-sm active:opacity-80"
            >
              <View className="h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <FontAwesome6 name="play" size={20} color="white" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-black text-white">
                  Seguir como {aliasGuardado}
                </Text>
                <Text className="text-sm font-semibold text-emerald-100 mt-0.5">
                  Tu sesión quedó guardada
                </Text>
              </View>
            </Pressable>
          )}

          <Pressable 
            onPress={() => router.push("/visitante-login")} 
            className="flex-row min-h-[76px] items-center gap-4 rounded-3xl bg-white px-5 py-4 shadow-sm border border-slate-200 active:opacity-80"
            style={{ transform: [{ scale: 1 }] }} 
          >
            <View className="h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-100">
              <FontAwesome6 name="map-location-dot" size={24} color="#3b82f6" />
            </View>
            
            <View className="flex-1">
              <Text className="text-xl font-black text-slate-800">
                Soy Visitante
              </Text>
              <Text className="text-sm font-semibold text-slate-500 mt-0.5">
                Ingresá tu apodo para jugar
              </Text>
            </View>

            <View className="items-center justify-center">
              <Text className="text-sm font-extrabold text-blue-500 uppercase tracking-wider">
                Jugar
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/admin-login")}
            className="flex-row items-center justify-center gap-2 py-2 active:opacity-70"
            accessibilityLabel="Ingresar al panel de administrador"
          >
            <Ionicons name="settings-outline" size={16} color="#64748b" />
            <Text className="text-sm font-semibold text-slate-500">
              ¿Trabajás en el museo? Ingresar al panel
            </Text>
          </Pressable>

        </View>
      </View>
    </View>
    </Zoomable>
  );
}