import { FontAwesome6, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from "expo-router";
import { useState, useCallback, useEffect, useRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View, Alert, Modal, ActivityIndicator, FlatList, BackHandler } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";

import { API_URL } from "../../config/api";
import { adminFetch } from "../../utils/adminApi";
import Zoomable from "../../components/Zoomable";

export default function CrearCaminoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        router.replace("/admin/caminos");
        return true;
      }
    );
    return () => backHandler.remove();
  }, [router]);
  
  const [nombre, setNombre] = useState("");
  const [duracion, setDuracion] = useState("");
  const [imagenUrl, setImagenUrl] = useState("");
  const [dificultad, setDificultad] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [guardando, setGuardando] = useState(false);

  useFocusEffect(useCallback(()=>{
    setNombre("");
    setDuracion("");
    setDescripcion("");
    setCaminoRequeridoId(null);
  }, [])
  );

  const [misionesSeleccionadas, setMisionesSeleccionadas] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [misionesDisponibles, setMisionesDisponibles] = useState<any[]>([]);
  const [cargandoMisiones, setCargandoMisiones] = useState(false);

  const [caminosDisponibles, setCaminosDisponibles] = useState<any[]>([]);
  const [caminoRequeridoId, setCaminoRequeridoId] = useState<number | null>(null);
  const [modalCaminoVisible, setModalCaminoVisible] = useState(false);

  useEffect(() => {
    const fetchCaminos = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/caminos`);
        if (respuesta.ok) {
          const data = await respuesta.json();
          setCaminosDisponibles(data.filter((c: any) => c.activo));
        }
      } catch (error) {
        console.error("Error al cargar caminos:", error);
      }
    };
    fetchCaminos();
  }, []);

  const nombreCaminoRequerido = caminosDisponibles.find(c => c.id === caminoRequeridoId)?.nombre;

  const guardarCamino = async () => {
    if(!nombre.trim() || !descripcion.trim()){
      Alert.alert("Error", "Completá el nombre y la descripción.");
      return;
    }
    const duracionNum = parseInt(duracion);
    if (!Number.isInteger(duracionNum) || duracionNum <= 0) {
      Alert.alert("Duración no válida", "La duración tiene que ser un entero mayor que 0 minutos.");
      return;
    }

    setGuardando(true);

    try{
      const respuesta = await adminFetch(`${API_URL}/caminos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: nombre,
          descripcion: descripcion,
          duracion: duracionNum,
          imagenUrl: imagenUrl.trim() || null,
          dificultad: dificultad.trim() || null,
          // Se crea oculto: se activa desde el detalle cuando tenga misiones
          activo: false,
          caminoRequeridoId: caminoRequeridoId,
          misiones: misionesSeleccionadas.map((m, index) => ({
            misionId: m.id,
            orden: index+1
          }))
        }),
      });
      
      if(respuesta.ok){
        Alert.alert("¡Listo!", "El camino se creó oculto. Abrí su detalle, agregá misiones y activalo cuando esté listo.");
        router.replace("/admin/caminos");
      } else {
        Alert.alert("Error", "Hubo un problema al crear el camino");
      }
    } catch (error){
      console.error(error);
      Alert.alert("Error", "No se pudo conectar al servidor");
    } finally {
      setGuardando(false);
    }
  }

  const abrirModalMisiones = async () => {
    setModalVisible(true);
    setCargandoMisiones(true);
    try{
      const respuesta = await fetch(`${API_URL}/misiones`);
      if(respuesta.ok){
        const data = await respuesta.json();
        
        // EL FILTRO CLAVE: Solo misiones activas y cuyos objetos (si existen) también estén activos
        const misionesSanas = data.filter((m: any) => m.activo && (!m.objeto || m.objeto.activo !== false));
        
        setMisionesDisponibles(misionesSanas);
      }
    } 
    catch(error){
      console.error(error);
      Alert.alert("Error", "No se pudieron cargar las misiones");
    } finally{
      setCargandoMisiones(false);
    }
  }

  const agregarMision = (mision: any) => {
    if(misionesSeleccionadas.some(m => m.id === mision.id)){
      Alert.alert("Error", "Esta misión ya fue seleccionada");
      return;
    }
    setMisionesSeleccionadas([...misionesSeleccionadas, mision]);
    setModalVisible(false);
  }

  const removerMision = (id: number) => {
    setMisionesSeleccionadas(misionesSeleccionadas.filter(m=> m.id !== id));
  }
  
  return (
    <Zoomable scrollRef={scrollRef}>
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      
      <View className="flex-row items-center px-4 py-4 border-b border-slate-100">
        <Pressable 
          onPress={() => router.replace("/admin/caminos")} 
          className="p-2 -ml-2 active:bg-slate-100 rounded-full"
        >
          <Ionicons name="arrow-back" size={24} color="#334155" />
        </Pressable>
        <Text className="text-lg font-bold text-slate-800 ml-2">
          Nuevo Camino
        </Text>
      </View>

      <ScrollView ref={scrollRef} className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>


        <View className="gap-6 pb-20">
          
          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Nombre del recorrido
            </Text>
            <Input
              placeholder="Ej: Tour Jurásico Interactivo"
              value={nombre}
              onChangeText={setNombre}
            />
            <Text className="text-xs text-slate-400 mt-1 ml-1">
              Escribí el nombre con el que los visitantes van a ver el recorrido.
            </Text>
          </View>

          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Duración estimada (minutos)
            </Text>
            <Input
              placeholder="Ej: 45"
              keyboardType="numeric"
              value={duracion}
              onChangeText={setDuracion}
            />
            {duracion && (!Number.isInteger(parseInt(duracion)) || parseInt(duracion) <= 0) ? (
              <Text className="text-xs text-red-500 font-bold mt-1 ml-1">Tiene que ser mayor que 0</Text>
            ) : (
              <Text className="text-xs text-slate-400 mt-1 ml-1">
                Escribí cuántos minutos dura el recorrido (solo el número).
              </Text>
            )}
          </View>

          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Imagen de portada (URL, opcional)
            </Text>
            <Input
              placeholder="https://…"
              value={imagenUrl}
              onChangeText={setImagenUrl}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Dificultad (opcional)
            </Text>
            <Input
              placeholder="Baja, Media o Alta (vacío = se calcula sola)"
              value={dificultad}
              onChangeText={setDificultad}
            />
            <View className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mt-2">
              <View className="mb-1.5">
                <Text className="text-xs font-bold text-amber-800">
                  La dificultad se calcula sola
                </Text>
              </View>
              <View className="gap-0.5">
                <View className="flex-row items-start">
                  <View className="h-1.5 w-1.5 rounded-full bg-amber-700 mt-1.5 mr-2" />
                  <Text className="flex-1 text-xs text-amber-800/90 leading-relaxed">
                    BAJA: hasta 15 min y hasta 2 misiones
                  </Text>
                </View>
                <View className="flex-row items-start">
                  <View className="h-1.5 w-1.5 rounded-full bg-amber-700 mt-1.5 mr-2" />
                  <Text className="flex-1 text-xs text-amber-800/90 leading-relaxed">
                    MEDIA: si un factor sube, sin pasar de 30 min ni de 4 misiones
                  </Text>
                </View>
                <View className="flex-row items-start">
                  <View className="h-1.5 w-1.5 rounded-full bg-amber-700 mt-1.5 mr-2" />
                  <Text className="flex-1 text-xs text-amber-800/90 leading-relaxed">
                    ALTA: si pasa de 30 min o tiene 5 o más misiones
                  </Text>
                </View>
                <View className="flex-row items-start mt-0.5">
                  <View className="h-1.5 w-1.5 rounded-full bg-amber-700 mt-1.5 mr-2" />
                  <Text className="flex-1 text-xs text-amber-800/90 leading-relaxed">
                    La dificultad la define el factor más exigente: duración o misiones
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Descripción
            </Text>
            <TextInput 
              placeholder="Describe el recorrido y lo que los visitantes aprenderán."
              multiline
              numberOfLines={4}
              value={descripcion}
              onChangeText={setDescripcion}
              className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-base text-zinc-900 focus:border-blue-500"
              style={{ minHeight: 100, textAlignVertical: 'top' }}
            />
            <Text className="text-xs text-slate-400 mt-1 ml-1">
              Escribí una descripción breve del recorrido para que los visitantes sepan de qué trata.
            </Text>
          </View>

          <View>
            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
              Desbloqueo (opcional)
            </Text>
            <Pressable
              onPress={() => setModalCaminoVisible(true)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 flex-row items-center justify-between active:bg-slate-50"
            >
              <Text className={nombreCaminoRequerido ? "text-base text-slate-800" : "text-base text-slate-400"}>
                {nombreCaminoRequerido ?? "Ninguno — disponible siempre"}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#64748b" />
            </Pressable>
            <Text className="text-xs text-slate-500 mt-2 ml-1">
              Si elegís un camino, el visitante deberá completarlo antes de poder iniciar este.
            </Text>
          </View>

        </View>

        <View className="pt-6 border-t border-slate-100 pb-20">
          <View className="flex-row items-center justify-between mb-4">
            <View>
              <Text className="text-lg font-bold text-slate-800">Misiones del Recorrido</Text>
              <Text className="text-xs text-slate-500">Agregá los retos en orden</Text>
            </View>
          </View>

          <Pressable onPress={abrirModalMisiones} className="flex-row items-center justify-center bg-blue-50 py-3 rounded-xl border border-blue-200 border-dashed mb-4 active:bg-blue-100">
            <FontAwesome6 name="plus" size={16} color="#2563eb" />
            <Text className="text-blue-600 font-bold ml-2">Seleccionar Misión</Text>
          </Pressable>

          <View className="gap-2">
            {misionesSeleccionadas.map((mision, index) => (
              <View key={mision.id} className="flex-row items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
                <View className="bg-slate-200 h-6 w-6 rounded-full items-center justify-center mr-3">
                  <Text className="text-xs font-bold text-slate-700">{index+1}</Text>
                </View>
                <Text className="flex-1 font-semibold text-slate-700">{mision.titulo}</Text>
                <Pressable onPress={() => removerMision(mision.id)} className="p-2 active:bg-red-50 rounded-lg">
                  <MaterialCommunityIcons name="trash-can-outline" size={20} color="#ef4444" />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View className="p-6 border-t border-slate-100 bg-white" style={{ paddingBottom: insets.bottom + 20 }}>
        <Button 
          label="Guardar Camino" 
          className="w-full bg-blue-600 rounded-2xl h-14"
          onPress={guardarCamino}
          disabled={guardando} 
        />
      </View>
      
      <Modal
          animationType="slide"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
      >
          <View className="flex-1 justify-end bg-slate-900/50">
              <View className="bg-white rounded-t-3xl h-3/4 p-6" style={{ paddingBottom: insets.bottom }}>
                  <View className="flex-row justify-between items-center mb-6">
                      <View>
                          <Text className="text-xl font-bold text-slate-800">Agregar Misión</Text>
                          <Text className="text-sm text-slate-500">Seleccioná un reto para el recorrido</Text>
                      </View>
                      <Pressable onPress={() => setModalVisible(false)} className="p-2 bg-slate-100 rounded-full">
                          <Ionicons name="close" size={24} color="#64748b" />
                      </Pressable>
                  </View>

                  {cargandoMisiones ? (
                      <ActivityIndicator size="large" color="#3B82F6" className="mt-10" />
                  ) : (
                      <FlatList 
                          data={misionesDisponibles}
                          keyExtractor={(item: any) => item.id.toString()}
                          showsVerticalScrollIndicator={false}
                          renderItem={({item}) => (
                              <Pressable 
                                  onPress={() => agregarMision(item)}
                                  className="p-4 rounded-2xl border mb-3 flex-row items-center justify-between border-slate-200 bg-white active:bg-slate-50"
                              >
                                  <View className="flex-1 pr-4">
                                      <Text className="text-base font-bold text-slate-700">{item.titulo}</Text>
                                      <Text className="text-xs text-slate-500 mt-1" numberOfLines={2}>{item.descripcion || "Sin descripción"}</Text>
                                  </View>
                                  <View className="bg-slate-100 px-3 py-1 rounded-full">
                                      <Text className="text-xs font-bold text-slate-500">{item.tipo}</Text>
                                  </View>
                              </Pressable>
                          )}
                          ListEmptyComponent={
                              <Text className="text-center text-slate-500 mt-10 font-medium">No hay misiones disponibles.</Text>
                          }
                      />
                  )}
              </View>
          </View>
      </Modal>

      <Modal
          animationType="slide"
          transparent={true}
          visible={modalCaminoVisible}
          onRequestClose={() => setModalCaminoVisible(false)}
      >
          <View className="flex-1 justify-end bg-slate-900/50">
              <View className="bg-white rounded-t-3xl h-2/3 p-6" style={{ paddingBottom: insets.bottom }}>
                  <View className="flex-row justify-between items-center mb-6">
                      <View>
                          <Text className="text-xl font-bold text-slate-800">Camino previo</Text>
                          <Text className="text-sm text-slate-500">¿Qué debe completar el visitante antes?</Text>
                      </View>
                      <Pressable onPress={() => setModalCaminoVisible(false)} className="p-2 bg-slate-100 rounded-full">
                          <Ionicons name="close" size={24} color="#64748b" />
                      </Pressable>
                  </View>

                  <FlatList
                      data={[{ id: null, nombre: "Ninguno — disponible siempre" }, ...caminosDisponibles]}
                      keyExtractor={(item: any) => String(item.id)}
                      showsVerticalScrollIndicator={false}
                      renderItem={({ item }) => (
                          <Pressable
                              onPress={() => {
                                  setCaminoRequeridoId(item.id);
                                  setModalCaminoVisible(false);
                              }}
                              className={`p-4 rounded-2xl border mb-3 flex-row items-center justify-between ${
                                  caminoRequeridoId === item.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                              }`}
                          >
                              <Text className="text-base font-bold text-slate-700 flex-1">{item.nombre}</Text>
                              {caminoRequeridoId === item.id && (
                                  <Ionicons name="checkmark-circle" size={22} color="#2563eb" />
                              )}
                          </Pressable>
                      )}
                  />
              </View>
          </View>
      </Modal>
    </View>
    </Zoomable>
  );
}