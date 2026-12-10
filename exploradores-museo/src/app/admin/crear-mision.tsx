import { useState, useCallback, useEffect } from 'react';
import { API_URL } from '../../config/api';
import { adminFetch } from '../../utils/adminApi';
import { View, Text, ScrollView, Pressable, TextInput, Alert, Modal, ActivityIndicator, FlatList, BackHandler } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect, useRouter } from 'expo-router'; 
import { Button } from '../../components/ui/button';

const TIPOS_MISION = [
    {
        id: "QR_OBJETO",
        titulo: "Encontrar Objeto",
        descripcion: "El visitante debe escanear el QR de una pieza",
        icono: "qrcode-scan",
        color: "bg-blue-500",
        colorLight: "bg-blue-50",
        textColor: "text-blue-600"
    },
    {
        id: "TRIVIA",
        titulo: "Trivia múltiple",
        descripcion: "Pregunta con opciones sobre piezas especificas",
        icono: "format-list-checks",
        color: "bg-blue-500",
        colorLight: "bg-blue-50",
        textColor: "text-blue-600"
    },
    {
        id: "EXPLICACION",
        titulo: "Respuesta abierta",
        descripcion: "El visitante explica con sus palabras y la IA evalúa la respuesta",
        icono: "text-box-edit-outline",
        color: "bg-amber-500",
        colorLight: "bg-amber-50",
        textColor: "text-amber-600"
    }
];

export default function CrearMisionScreen() {
    const insets = useSafeAreaInsets();
    const routerNav = useRouter();
    const [tipoSeleccionado, setTipoSeleccionado] = useState<string | null>(null);

    useEffect(() => {
        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                routerNav.replace("/admin/misiones");
                return true;
            }
        );
        return () => backHandler.remove();
    }, [routerNav]);
    const [titulo, setTitulo] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [puntos, setPuntos] = useState("10");
    const [guardando, setGuardando] = useState(false);

    const [opcionA, setOpcionA] = useState("");
    const [opcionB, setOpcionB] = useState("");
    const [opcionC, setOpcionC] = useState("");
    const [respuestaEsperada, setRespuestaEsperada] = useState("");
    const [pista, setPista] = useState("");
    const [objetoId, setObjetoId] = useState(null);

    const [objetos, setObjetos] = useState([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [nombreObjeto, setNombreObjeto] = useState("");
    const [cargandoObjetos, setCargandoObjetos] = useState(false);
    
    useFocusEffect(useCallback(() => {
        setTitulo("");
        setDescripcion("");
        setTipoSeleccionado(null);
        setPuntos("");
        setGuardando(false);
        setOpcionA("");
        setOpcionB("");
        setOpcionC("");
        setRespuestaEsperada("");
        setPista("");
        setObjetoId(null);
        }, [])
      );

    const guardarMision = async () => {
        if(!titulo.trim() || !tipoSeleccionado){
          Alert.alert("Error", "El título y el tipo son obligatorios");
          return;
        }

        if (tipoSeleccionado === "EXPLICACION" && !respuestaEsperada.trim()) {
          Alert.alert("Error", "La respuesta esperada es obligatoria para una respuesta abierta");
          return;
        }

        if (tipoSeleccionado === "TRIVIA" && (!opcionA.trim() || !opcionB.trim() || !opcionC.trim())) {
          Alert.alert("Error", "Las tres opciones de la trivia son obligatorias (la A es la correcta)");
          return;
        }

        const puntosNum = parseInt(puntos);
        if (!Number.isInteger(puntosNum) || puntosNum <= 0) {
          Alert.alert("Puntos no válidos", "Los puntos tienen que ser un entero mayor que 0.");
          return;
        }

      setGuardando(true);
      

      const payload: any = {
        titulo,
        descripcion,
        tipo: tipoSeleccionado,
        puntos: puntosNum,
        objetoId,
        pista: pista.trim() || null
      };

      if(tipoSeleccionado === "TRIVIA"){
        payload.opciones = [opcionA, opcionB, opcionC];
        payload.respuestaCorrecta = opcionA
      }else if(tipoSeleccionado === "EXPLICACION"){
        payload.respuestaCorrecta = respuestaEsperada.trim();
      }

      try {
        const respuesta = await adminFetch(`${API_URL}/misiones`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json'},
          body: JSON.stringify(payload),
        });

        if(respuesta.ok){
          Alert.alert("¡Listo!", "La misión se creó correctamente");
          router.replace("/admin/misiones");
        } else {
          Alert.alert("Error", "Hubo un problema al guardar en el servidor");
        }
      }catch(error){
        console.error(error);
        Alert.alert("Error", "Falla en la conexión con el servidor");
      }finally{
        setGuardando(false);
      }
    }

    const abrirModalObjetos = async () => {
        setModalVisible(true);
        setCargandoObjetos(true);
        try {
            const respuesta = await fetch(`${API_URL}/objetos`);
            if (respuesta.ok) {
                const data = await respuesta.json();
                setObjetos(data);
            } else {
                Alert.alert("Error", "No se pudieron cargar los objetos");
            }
        } catch (error) {
            console.error("Error al cargar objetos:", error);
        } finally {
            setCargandoObjetos(false);
        }
    };

    return (
        <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top }}>
            
            <View className="flex-row items-center px-4 py-4 border-b border-slate-100 bg-white">
                <Pressable onPress={() => router.replace("/admin/misiones")} className="p-2 -ml-2 active:bg-slate-100 rounded-full">
                    <Ionicons name="arrow-back" size={24} color="#334155" />
                </Pressable>
                <Text className="text-lg font-bold text-slate-800 ml-2">Nueva Misión</Text>
            </View>

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
                
                <View className="mb-8">
                    <Text className="text-base font-bold text-slate-800 mb-3">¿Qué tipo de reto es?</Text>
                    <View className="gap-3">
                        {TIPOS_MISION.map((tipo) => (
                            <Pressable
                                key={tipo.id}
                                onPress={() => setTipoSeleccionado(tipo.id)}
                                className={`flex-row items-center p-4 rounded-2xl border ${
                                    tipoSeleccionado === tipo.id 
                                        ? 'border-blue-500 bg-white' 
                                        : 'border-slate-200 bg-white opacity-60'
                                }`}
                            >
                                <View className={`h-12 w-12 rounded-xl items-center justify-center ${tipoSeleccionado === tipo.id ? tipo.color : 'bg-slate-100'}`}>
                                    <MaterialCommunityIcons 
                                        name={tipo.icono as any} 
                                        size={24} 
                                        color={tipoSeleccionado === tipo.id ? 'white' : '#94a3b8'} 
                                    />
                                </View>
                                <View className="flex-1 ml-4">
                                    <Text className={`text-base font-bold ${tipoSeleccionado === tipo.id ? 'text-slate-800' : 'text-slate-500'}`}>
                                        {tipo.titulo}
                                    </Text>
                                    <Text className="text-xs text-slate-400 mt-0.5">
                                        {tipo.descripcion}
                                    </Text>
                                </View>
                                
                                <View className={`h-5 w-5 rounded-full border-2 items-center justify-center ${tipoSeleccionado === tipo.id ? 'border-blue-500' : 'border-slate-300'}`}>
                                    {tipoSeleccionado === tipo.id && <View className="h-2.5 w-2.5 rounded-full bg-blue-500" />}
                                </View>
                            </Pressable>
                        ))}
                    </View>
                </View>

                {tipoSeleccionado && (
                    <View className="pt-6 border-t border-slate-200">
                        <Text className="text-base font-bold text-slate-800 mb-4">Configurar Detalles</Text>
                        
                        <View className="mb-6">
                            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Título de la misión</Text>
                            <TextInput 
                                value={titulo}
                                onChangeText={setTitulo}
                                placeholder="Ej: El misterio del telégrafo"
                                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800"
                            />
                            <Text className="text-xs text-slate-400 mt-1 ml-1">
                                Escribí el título corto con el que se va a ver la misión.
                            </Text>
                        </View>
                        <View className="mb-6">
                            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
                                {tipoSeleccionado === "EXPLICACION" ? "Consigna para el visitante" : "Descripción (Opcional)"}
                            </Text>
                            <TextInput 
                                value={descripcion}
                                onChangeText={setDescripcion}
                                placeholder={tipoSeleccionado === "EXPLICACION" ? "Ej: Explicá con tus palabras por qué esta pieza es importante." : "Explicá de qué trata la misión..."}
                                multiline
                                numberOfLines={3}
                                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800"
                                style={{ minHeight: 80, textAlignVertical: 'top' }}
                            />
                            <Text className="text-xs text-slate-400 mt-1 ml-1">
                                {tipoSeleccionado === "EXPLICACION"
                                    ? "Escribí lo que le vas a pedir que explique al visitante."
                                    : "Escribí de qué trata la misión (puede quedar vacía)."}
                            </Text>
                        </View>
                        <View className="mb-6">
                            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Puntos de recompensa</Text>
                            <TextInput 
                                value={puntos}
                                onChangeText={setPuntos}
                                keyboardType="numeric"
                                placeholder="Ej: 10"
                                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800"
                            />
                            {puntos && (!Number.isInteger(parseInt(puntos)) || parseInt(puntos) <= 0) ? (
                                <Text className="text-xs text-red-500 font-bold mt-1 ml-1">Tiene que ser mayor que 0</Text>
                            ) : (
                                <Text className="text-xs text-slate-400 mt-1 ml-1">
                                    Escribí cuántos puntos gana el visitante al completarla (solo el número).
                                </Text>
                            )}
                        </View>
                        <View className="mb-6">
                            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Pista (opcional)</Text>
                            <TextInput
                                value={pista}
                                onChangeText={setPista}
                                placeholder="Ej: Fijate en los materiales del objeto y en cómo se usaba..."
                                multiline
                                numberOfLines={3}
                                className="w-full rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-base text-slate-800"
                                style={{ minHeight: 80, textAlignVertical: 'top' }}
                            />
                            <Text className="text-xs text-slate-500 mt-2 ml-1">
                                El visitante puede pedirla en cualquier momento; resta 30% de los puntos.
                            </Text>
                        </View>

                        {(tipoSeleccionado === "QR_OBJETO" || tipoSeleccionado === "EXPLICACION") && (
                            <Pressable 
                                onPress={abrirModalObjetos}
                                className="bg-blue-50 p-4 rounded-2xl border border-blue-200 items-center justify-center py-6 border-dashed active:bg-blue-100"
                            >
                                <MaterialCommunityIcons name={tipoSeleccionado === "EXPLICACION" ? "cube-outline" : "cube-scan"} size={32} color="#3b82f6" />
                                <Text className="text-blue-700 font-bold mt-2 text-center">
                                    {objetoId
                                        ? `Objeto seleccionado: ${nombreObjeto}`
                                        : tipoSeleccionado === "EXPLICACION"
                                            ? "Tocar para vincular la pieza (opcional)"
                                            : "Tocar para seleccionar un Objeto del museo"}
                                </Text>
                            </Pressable>
                        )}
                        {tipoSeleccionado === "TRIVIA" && (
                            <View className="gap-3">
                                <View>
                                    <TextInput value={opcionA} onChangeText={setOpcionA} placeholder="Opción A (Correcta)" className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base" />
                                    <Text className="text-xs text-slate-400 mt-1 ml-1">
                                        Escribí la respuesta correcta de la trivia acá.
                                    </Text>
                                </View>
                                <View>
                                    <TextInput value={opcionB} onChangeText={setOpcionB} placeholder="Opción B (Falsa)" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base" />
                                    <Text className="text-xs text-slate-400 mt-1 ml-1">
                                        Escribí una respuesta incorrecta para la trivia.
                                    </Text>
                                </View>
                                <View>
                                    <TextInput value={opcionC} onChangeText={setOpcionC} placeholder="Opción C (Falsa)" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base" />
                                    <Text className="text-xs text-slate-400 mt-1 ml-1">
                                        Escribí otra respuesta incorrecta para la trivia.
                                    </Text>
                                </View>
                            </View>
                        )}

                        {tipoSeleccionado === "EXPLICACION" && (
                            <View>
                                <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Respuesta esperada (referencia para la IA)</Text>
                                <TextInput
                                    value={respuestaEsperada}
                                    onChangeText={setRespuestaEsperada}
                                    placeholder="Ej: La pieza es importante porque muestra cómo se usaba en la vida cotidiana y qué técnicas desarrollaron."
                                    multiline
                                    numberOfLines={4}
                                    className="w-full rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-slate-800"
                                    style={{ minHeight: 110, textAlignVertical: 'top' }}
                                />
                                <Text className="text-xs text-slate-500 mt-2 ml-1">
                                    La IA compara la respuesta del visitante contra esta referencia. Escribí una respuesta modelo completa.
                                </Text>
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>
            <View className="p-6 border-t border-slate-100 bg-white" style={{ paddingBottom: insets.bottom + 20 }}>
              <Button 
                  label="Guardar Misión" 
                  className="w-full bg-blue-600 rounded-full h-14"
                  onPress={guardarMision}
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
                                  <Text className="text-xl font-bold text-slate-800">Seleccionar Objeto</Text>
                                  <Text className="text-sm text-slate-500">¿Qué pieza deben escanear?</Text>
                              </View>
                              <Pressable onPress={() => setModalVisible(false)} className="p-2 bg-slate-100 rounded-full">
                                  <Ionicons name="close" size={24} color="#64748b" />
                              </Pressable>
                          </View>

                          {cargandoObjetos ? (
                              <ActivityIndicator size="large" color="#3B82F6" className="mt-10" />
                          ) : (
                              <FlatList 
                                  data={objetos}
                                  keyExtractor={(item: any) => item.id.toString()}
                                  showsVerticalScrollIndicator={false}
                                  renderItem={({item}) => (
                                      <Pressable 
                                          onPress={() => {
                                              setObjetoId(item.id);
                                              setNombreObjeto(item.nombre); // Asegurate que tu modelo Prisma tenga "nombre"
                                              setModalVisible(false);
                                          }}
                                          className={`p-4 rounded-2xl border mb-3 flex-row items-center justify-between ${
                                              objetoId === item.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                                          }`}
                                      >
                                          <View className="flex-1">
                                              <Text className="text-base font-bold text-slate-700">{item.nombre}</Text>
                                              <Text className="text-xs text-slate-500 mt-1" numberOfLines={1}>{item.descripcion}</Text>
                                          </View>
                                          {objetoId === item.id && (
                                              <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                                          )}
                                      </Pressable>
                                  )}
                                  ListEmptyComponent={
                                      <Text className="text-center text-slate-500 mt-10 font-medium">No hay objetos cargados en el museo aún.</Text>
                                  }
                              />
                          )}
                      </View>
                  </View>
              </Modal>
        </View>
    );
}