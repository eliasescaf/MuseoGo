import { Text, View, Pressable, LogBox, Alert, ActivityIndicator, TextInput } from "react-native";
import { useState, useCallback } from "react";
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

  useFocusEffect(useCallback(() => {
    fetch(`${API_URL}/config/MULTIJUGADOR`)
      .then(r => r.json())
      .then(data => setMultijugador(data.valor === 'ON'))
      .catch(() => setMultijugador(false));
    fetch(`${API_URL}/config/MENSAJE_POST_MISION`)
      .then(r => r.json())
      .then(data => setMensajePost(data.valor && data.valor !== 'OFF' ? data.valor : ''))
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
    <Zoomable>
    <View className="flex-1 bg-slate-50 px-6 pt-16">

      <View className="mb-8">
        <Text className="text-3xl font-black text-slate-800 tracking-tight">
          Configuración
        </Text>
        <Text className="text-slate-500 font-semibold mt-1">
          Preferencias del sistema
        </Text>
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
        <TextInput
          value={nuevoAdmin.nombre}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, nombre: v })}
          placeholder="Nombre"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 mb-3"
        />
        <TextInput
          value={nuevoAdmin.email}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, email: v })}
          placeholder="Email"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-base text-slate-800 mb-3"
        />
        <TextInput
          value={nuevoAdmin.password}
          onChangeText={(v) => setNuevoAdmin({ ...nuevoAdmin, password: v })}
          placeholder="Contraseña (mínimo 8 caracteres)"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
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
      <View className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 mt-4">
        <Text className="text-base font-bold text-slate-800">Mensaje al completar una misión</Text>
        <Text className="text-sm text-slate-500 mt-1 mb-3">
          Se muestra en la pantalla de resultado de cada misión. Si queda vacío, se usan los textos actuales.
        </Text>
        <TextInput
          value={mensajePost}
          onChangeText={setMensajePost}
          placeholder="Ej: ¡Buen trabajo, explorador! El museo te agradece tu visita."
          multiline
          numberOfLines={3}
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
              if (respuesta.ok) Alert.alert('¡Listo!', 'El mensaje se guardó');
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
        <View className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 mt-4">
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
    </Zoomable>
  );
}
