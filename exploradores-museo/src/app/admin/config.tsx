import { Text, View, Pressable, LogBox, Alert, ActivityIndicator, TextInput, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { API_URL } from "../../config/api";
import { adminFetch } from "../../utils/adminApi";
import Zoomable from "../../components/Zoomable";

LogBox.ignoreLogs([
  'findNodeHandle is deprecated in StrictMode',
  'Warning: findNodeHandle is deprecated'
]);

export default function Screen() {
  const [multijugador, setMultijugador] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [estadisticas, setEstadisticas] = useState<any>(null);
  const [mensajePost, setMensajePost] = useState('');
  const [nuevoAdmin, setNuevoAdmin] = useState({ nombre: '', email: '', password: '' });
  const [creandoAdmin, setCreandoAdmin] = useState(false);
  const [guardandoMensaje, setGuardandoMensaje] = useState(false);
  const [atribucionMensaje, setAtribucionMensaje] = useState<{ por: string; cuando: string } | null>(null);
  const scrollRef = useRef<any>(null);
  const posicionMensaje = useRef(0);
  const posicionStats = useRef(0);
  const irASeccion = (posicion: number) => scrollRef.current?.scrollTo({ y: Math.max(0, posicion - 90), animated: true });

  useFocusEffect(useCallback(() => {
    fetch(`${API_URL}/config/MULTIJUGADOR`)
      .then(r => r.json())
      .then(data => setMultijugador(data.valor === 'ON'))
      .catch(() => setMultijugador(false));
    fetch(`${API_URL}/config/MENSAJE_POST_MISION`)
      .then(r => r.json())
      .then(data => {
        setMensajePost(data.valor && data.valor !== 'OFF' ? data.valor : '');
        if (data.actualizadoPor) setAtribucionMensaje({ por: data.actualizadoPor, cuando: data.actualizadoEn });
      })
      .catch(() => setMensajePost(''));
    adminFetch(`${API_URL}/admin/estadisticas`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setEstadisticas(data); })
      .catch(() => { /* las estadísticas son opcionales */ });
    return () => {};
  }, []));

  const cambiarMultijugador = async () => {
    if (guardando || multijugador === null) return;
    const nuevoValor = !multijugador;
    // Apagar es un cambio global e inmediato para todos los visitantes: confirmar
    if (!nuevoValor) {
        const confirmado = await new Promise<boolean>((resolve) => {
            Alert.alert(
                '¿Apagar el multijugador?',
                'Afecta al instante a todos los visitantes: no van a poder crear ni unirse a salas.',
                [
                    { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
                    { text: 'Apagar igual', style: 'destructive', onPress: () => resolve(true) },
                ]
            );
        });
        if (!confirmado) return;
    }
    setMultijugador(nuevoValor);
    setGuardando(true);
    try {
      const respuesta = await adminFetch(`${API_URL}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clave: 'MULTIJUGADOR', valor: nuevoValor ? 'ON' : 'OFF' })
      });
      if (!respuesta.ok) setMultijugador(!nuevoValor);
    } catch (error) {
      console.error(error);
      setMultijugador(!nuevoValor);
      Alert.alert("Error", "No se pudo conectar al servidor");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Zoomable scrollRef={scrollRef}>
    <ScrollView ref={scrollRef} className="flex-1 bg-slate-50" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
    <View className="px-6 pt-16">

      <View className="flex-row items-center mb-5">
        <View className="w-12 h-12 rounded-2xl bg-[#0F1F3D] items-center justify-center mr-3">
          <Ionicons name="settings" size={26} color="white" />
        </View>
        <View>
          <Text className="text-3xl font-black text-slate-800 tracking-tight">
            Configuración
          </Text>
          <Text className="text-slate-500 font-semibold">
            Preferencias y estadísticas del museo
          </Text>
        </View>
      </View>

      {/* Barra de secciones: atajos visibles a cada bloque de la pantalla */}
      <View className="flex-row gap-2 mb-6">
        <Pressable onPress={() => irASeccion(0)} accessibilityLabel="Ir a configuración" className="flex-row items-center bg-[#0F1F3D] rounded-full px-3.5 py-2 active:opacity-80">
          <Ionicons name="settings-outline" size={15} color="white" />
          <Text className="text-white text-xs font-bold ml-1.5">Configuración</Text>
        </Pressable>
        <Pressable onPress={() => irASeccion(posicionMensaje.current)} accessibilityLabel="Ir al mensaje al completar" className="flex-row items-center bg-white border border-slate-200 rounded-full px-3.5 py-2 active:bg-slate-50">
          <Ionicons name="chatbubble-ellipses-outline" size={15} color="#334155" />
          <Text className="text-slate-700 text-xs font-bold ml-1.5">Mensaje</Text>
        </Pressable>
        <Pressable
          onPress={() => irASeccion(posicionStats.current)}
          disabled={!estadisticas}
          accessibilityLabel="Ir a estadísticas"
          className={`flex-row items-center rounded-full px-3.5 py-2 border ${estadisticas ? 'bg-amber-50 border-amber-200 active:bg-amber-100' : 'bg-white border-slate-200 opacity-40'}`}
        >
          <Ionicons name="bar-chart-outline" size={15} color="#92400e" />
          <Text className="text-amber-800 text-xs font-bold ml-1.5">Estadísticas</Text>
        </Pressable>
      </View>

      {/* ADM23: multijugador habilitado/deshabilitado */}
      <View className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200">
        <View className="flex-row items-center justify-between">

          <View className="flex-1 pr-4">
            <Text className="text-base font-bold text-slate-800">
              Multijugador
            </Text>
            <Text className="text-sm font-medium text-slate-500 mt-1">
              Permite que los visitantes creen salas de grupo con PIN y compitan entre ellos
            </Text>
          </View>

          {multijugador === null ? (
            <ActivityIndicator />
          ) : (
            <Pressable
              onPress={cambiarMultijugador}
              disabled={guardando}
              accessibilityRole="switch"
              accessibilityState={{ checked: multijugador }}
              accessibilityLabel="Multijugador"
              className={`w-14 h-8 rounded-full justify-center px-1 transition-colors ${multijugador ? 'bg-blue-500' : 'bg-slate-300'}`}
            >
              <View className={`w-6 h-6 bg-white rounded-full shadow-sm transition-transform ${multijugador ? 'translate-x-6' : 'translate-x-0'}`} />
            </Pressable>
          )}

        </View>
      </View>

      {/* ADM01: alta de administradores (solo con sesión iniciada) */}
      <View className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 mt-4">
        <Text className="text-base font-bold text-slate-800">Nuevo administrador</Text>
        <Text className="text-sm text-slate-500 mt-1 mb-3">
          La nueva cuenta puede iniciar sesión en el panel con su nombre/email y contraseña.
        </Text>
        <Text className="text-sm font-bold text-slate-700 mb-1.5 ml-1">Nombre</Text>
        <TextInput
          value={nuevoAdmin.nombre}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, nombre: v })}
          placeholder="Nombre"
          placeholderTextColor="#94A3B8"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 mb-3"
        />
        <Text className="text-sm font-bold text-slate-700 mb-1.5 ml-1 mt-1">Email</Text>
        <TextInput
          value={nuevoAdmin.email}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, email: v })}
          placeholder="Email"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-base text-slate-800 mb-3"
        />
        <Text className="text-sm font-bold text-slate-700 mb-1.5 ml-1 mt-1">Contraseña</Text>
        <TextInput
          value={nuevoAdmin.password}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, password: v })}
          placeholder="Contraseña (mínimo 8 caracteres)"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor="#94A3B8"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800"
        />
        <Pressable
          onPress={async () => {
            if (!nuevoAdmin.nombre.trim() || !nuevoAdmin.email.trim() || !nuevoAdmin.password.trim()) {
              Alert.alert('Error', 'Completá nombre, email y contraseña');
              return;
            }
            setCreandoAdmin(true);
            try {
              const respuesta = await adminFetch(`${API_URL}/admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(nuevoAdmin)
              });
              const data = await respuesta.json().catch(() => null);
              if (respuesta.ok) {
                Alert.alert('¡Listo!', `Se creó el administrador ${data?.email}`);
                setNuevoAdmin({ nombre: '', email: '', password: '' });
              } else {
                Alert.alert('Error', data?.error || 'No se pudo crear el administrador');
              }
            } catch {
              Alert.alert('Error', 'No se pudo conectar con el servidor');
            } finally {
              setCreandoAdmin(false);
            }
          }}
          disabled={creandoAdmin}
          className={`rounded-2xl h-12 items-center justify-center mt-3 ${creandoAdmin ? 'bg-blue-300' : 'bg-blue-600 active:bg-blue-700'}`}
        >
          <Text className="text-white font-bold">{creandoAdmin ? 'Creando…' : 'Crear administrador'}</Text>
        </Pressable>
      </View>

      {/* ADM15: qué se muestra al completar una misión (vacío = textos actuales) */}
      <View onLayout={(e) => { posicionMensaje.current = e.nativeEvent.layout.y; }} className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 mt-4">
        <Text className="text-base font-bold text-slate-800">Mensaje al completar una misión</Text>
        {atribucionMensaje && (
          <Text className="text-xs text-slate-400 mt-1">
            Último cambio: {atribucionMensaje.por} · {new Date(atribucionMensaje.cuando).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </Text>
        )}
        <Text className="text-sm text-slate-500 mt-1 mb-3">
          Se muestra en la pantalla de resultado de cada misión. Si queda vacío, se usan los textos actuales.
        </Text>
        <TextInput
          value={mensajePost}
          onChangeText={setMensajePost}
          placeholder="Ej: ¡Buen trabajo, explorador! El museo te agradece tu visita."
          multiline
          numberOfLines={3}
          placeholderTextColor="#94A3B8"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800"
          style={{ minHeight: 70, textAlignVertical: 'top' }}
        />
        <Pressable
          onPress={async () => {
            setGuardandoMensaje(true);
            try {
              const respuesta = await adminFetch(`${API_URL}/config`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clave: 'MENSAJE_POST_MISION', valor: mensajePost.trim() })
              });
              if (respuesta.ok) {
                const dataGuardada = await respuesta.clone().json().catch(() => null);
                if (dataGuardada?.actualizadoPor) setAtribucionMensaje({ por: dataGuardada.actualizadoPor, cuando: dataGuardada.actualizadoEn });
                Alert.alert('¡Listo!', 'El mensaje se guardó');
              }
              else Alert.alert('Error', 'No se pudo guardar el mensaje');
            } catch {
              Alert.alert('Error', 'No se pudo conectar con el servidor');
            } finally {
              setGuardandoMensaje(false);
            }
          }}
          disabled={guardandoMensaje}
          className={`rounded-2xl h-12 items-center justify-center mt-3 ${guardandoMensaje ? 'bg-blue-300' : 'bg-blue-600 active:bg-blue-700'}`}
        >
          <Text className="text-white font-bold">{guardandoMensaje ? 'Guardando…' : 'Guardar mensaje'}</Text>
        </Pressable>
      </View>

      {/* Estadísticas del museo (idea del informe): qué falla más y qué se completa más */}
      {estadisticas && (
        <View onLayout={(e) => { posicionStats.current = e.nativeEvent.layout.y; }} className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 mt-4">
          <Text className="text-base font-bold text-slate-800 mb-1">Estadísticas del museo</Text>
          <Text className="text-sm text-slate-500 mb-4">
            Puntaje promedio de las respuestas: {estadisticas.puntajePromedio ?? '—'}/100
          </Text>

          <Text className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
            Misiones con más fallos
          </Text>
          {estadisticas.misionesConMasFallos?.length ? estadisticas.misionesConMasFallos.map((m: any) => (
            <View key={m.misionId} className="flex-row items-center justify-between py-1.5 border-b border-slate-100">
              <Text className="flex-1 text-sm text-slate-700 pr-2" numberOfLines={1}>{m.titulo}</Text>
              <Text className="text-sm font-bold text-amber-700">{m.porcentajeFallo}% fallos</Text>
              <Text className="text-xs text-slate-400 ml-2">({m.intentosFallidos}/{m.intentosTotales})</Text>
            </View>
          )) : <Text className="text-sm text-slate-400">Todavía no hay respuestas registradas.</Text>}

          <Text className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-4 mb-2">
            Caminos más completados
          </Text>
          {estadisticas.caminosMasCompletados?.length ? estadisticas.caminosMasCompletados.map((c: any) => (
            <View key={c.caminoId} className="flex-row items-center justify-between py-1.5 border-b border-slate-100">
              <Text className="flex-1 text-sm text-slate-700 pr-2" numberOfLines={1}>{c.nombre}</Text>
              <Text className="text-sm font-bold text-emerald-700">{c.completados} veces</Text>
            </View>
          )) : <Text className="text-sm text-slate-400">Todavía no se completó ningún camino.</Text>}
        </View>
      )}

    </View>
    </ScrollView>
    </Zoomable>
  );
}
