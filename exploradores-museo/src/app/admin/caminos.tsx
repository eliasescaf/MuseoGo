import { Ionicons, FontAwesome6 } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCallback, useRef, useState } from "react";

import {API_URL} from "../../config/api";
import { adminFetch } from "../../utils/adminApi";
import Zoomable from "../../components/Zoomable";

export default function CaminosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);

  const [caminos, setCaminos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [stats, setStats] = useState<{ visitantesHoy: number; caminosActivos: number; misionConMasFallos: { titulo: string; fallos: number } | null } | null>(null);

  const cargarCaminos = () => {
    setCargando(true);
    fetch(`${API_URL}/caminos`)
      .then(response => response.json())
      .then((data) => {
        setCaminos(data);
        setCargando(false);
      })
      .catch((error) => {
        console.error('Error al obtener los caminos:', error);
        setCargando(false);
      })
  }

  useFocusEffect(useCallback(() => {
    setCargando(true);
    adminFetch(`${API_URL}/admin/stats`)
      .then(response => response.ok ? response.json() : null)
      .then((data) => { if (data) setStats(data); })
      .catch(() => { /* los indicadores son opcionales */ });
    fetch(`${API_URL}/caminos`)
      .then(response => response.json())
      .then((data) => {
        setCaminos(data);
        setCargando(false);
      })
      .catch((error) => {
        console.error('Error al obtener los caminos:', error);
        setCargando(false);
      })
  }, [])
  );
  return (
    <Zoomable scrollRef={scrollRef}>
    <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top + 20 }}>
      
      <View className="px-6 mb-6 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-3xl font-black text-slate-800 tracking-tight">
            Caminos
          </Text>
          <Text className="text-slate-500 font-semibold mt-1">
            Gestioná los recorridos temáticos
          </Text>
        </View>

        {/* Acceso a Configuración (ADM23: toggle de multijugador) */}
        <Pressable
          onPress={() => router.push("/admin/config")}
          className="h-11 w-11 items-center justify-center rounded-2xl bg-white border border-slate-200 active:bg-slate-100"
        >
          <Ionicons name="settings-outline" size={22} color="#64748b" />
        </Pressable>
      </View>

      <ScrollView ref={scrollRef} className="flex-1 px-6" showsVerticalScrollIndicator={false}>

        {stats && (
          <View className="flex-row flex-wrap gap-2 mb-6">
            <View className="bg-white border border-slate-200 rounded-2xl px-3 py-2">
              <Text className="text-[10px] font-bold text-slate-400 uppercase">{stats.visitantesHoy} visitas hoy</Text>
            </View>
            <View className="bg-white border border-slate-200 rounded-2xl px-3 py-2">
              <Text className="text-[10px] font-bold text-slate-400 uppercase">{stats.caminosActivos} caminos activos</Text>
            </View>
            {stats.misionConMasFallos && (
              <View className="bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2">
                <Text className="text-[10px] font-bold text-amber-700 uppercase" numberOfLines={1}>
                  Más fallos: {stats.misionConMasFallos.titulo} ({stats.misionConMasFallos.fallos})
                </Text>
              </View>
            )}
          </View>
        )}

        <Pressable 
          onPress={() => router.replace("/admin/crear-camino")} 
          className="flex-row items-center gap-4 rounded-3xl bg-blue-500 px-5 py-4 shadow-sm active:bg-blue-600 mb-8"
        >
          <View className="h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <FontAwesome6 name="plus" size={20} color="white" />
          </View>
          <View className="flex-1">
            <Text className="text-lg font-bold text-white">
              Crear Nuevo Camino
            </Text>
            <Text className="text-xs font-medium text-blue-100 mt-0.5">
              Armar un recorrido con misiones
            </Text>
          </View>
        </Pressable>

        <Text className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">
          Caminos Existentes
        </Text>

        <View className="gap-3 pb-10">
          {cargando ? (
            <ActivityIndicator size="large" color="#3B82F6" className="mt-10" />
          ): caminos.length === 0 ? (
            <Text className="text-center font-medium text-slate-400">No hay caminos disponibles</Text>
          ) : (
            caminos.map((camino: any) => (
            <Pressable
              onPress={() => router.replace(`/admin/caminos/${camino.id}`)} 
              key={camino.id}
              className="flex-row items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 active:bg-slate-50"
            >
              <View className="flex-1 pr-4"> 
                <Text className="text-base font-bold text-slate-700">
                  {camino.nombre}
                </Text>
                <Text className="text-xs font-medium text-slate-500 mt-1" numberOfLines={1}>
                    {camino.descripcion}
                </Text>
              </View>

              <View className="items-end gap-2">
                
                {camino.duracion ? (
                  <View className="flex-row items-center bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                    <Ionicons name="time-outline" size={12} color="#64748b" />
                    <Text className="text-[10px] font-bold text-slate-500 ml-1">
                      {camino.duracion} min
                    </Text>
                  </View>
                ) : null}
                <View className={`px-3 py-1 rounded-full ${camino.activo ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                  <Text className={`text-[10px] font-bold ${camino.activo ? 'text-emerald-700' : 'text-slate-500'}`}>
                    {camino.activo ? 'ACTIVO' : 'OCULTO'}
                  </Text>
                </View>
                {camino._count?.misiones === 0 && (
                  <View className="px-3 py-1 rounded-full bg-amber-100">
                    <Text className="text-[10px] font-bold text-amber-700">SIN MISIONES</Text>
                  </View>
                )}

              </View>
            </Pressable>
          )))}
        </View>
      </ScrollView>
    </View>
    </Zoomable>
  );
}