import React, { useState } from 'react';
import { 
  Modal, View, Text, TextInput, TouchableOpacity, 
  ScrollView, Alert, KeyboardAvoidingView, Platform 
} from 'react-native';
import { Plus, Trash2, X, CheckSquare, Square } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

interface CreatePollModalProps {
  isVisible: boolean;
  onClose: () => void;
  onCreatePoll: (question: string, options: string[], multipleChoices: boolean, anonymous: boolean) => void;
  onUpdatePoll?: (question: string, options: string[], multipleChoices: boolean, anonymous: boolean) => void;
  initialData?: {
    question: string;
    options: string[];
    multipleChoices: boolean;
    anonymous: boolean;
  };
}

export const CreatePollModal: React.FC<CreatePollModalProps> = ({
  isVisible,
  onClose,
  onCreatePoll,
  onUpdatePoll,
  initialData
}) => {
  const { t } = useTranslation();
  const [question, setQuestion] = useState(initialData?.question || '');
  const [options, setOptions] = useState<string[]>(initialData?.options || ['', '']);
  const [multipleChoices, setMultipleChoices] = useState(initialData?.multipleChoices || false);
  const [anonymous, setAnonymous] = useState(initialData?.anonymous || false);

  React.useEffect(() => {
    if (isVisible && initialData) {
      setQuestion(initialData.question);
      setOptions(initialData.options);
      setMultipleChoices(initialData.multipleChoices);
      setAnonymous(initialData.anonymous);
    } else if (isVisible && !initialData) {
      setQuestion('');
      setOptions(['', '']);
      setMultipleChoices(false);
      setAnonymous(false);
    }
  }, [isVisible, initialData]);

  const handleAddOption = () => {
    if (options.length >= 10) {
      return;
    }
    setOptions([...options, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) {
      return;
    }
    const newOptions = [...options];
    newOptions.splice(index, 1);
    setOptions(newOptions);
  };

  const handleOptionChange = (text: string, index: number) => {
    const newOptions = [...options];
    newOptions[index] = text;
    setOptions(newOptions);
  };

  const handleSubmit = () => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      Alert.alert(t('server_modals.error'), t('polls.error_question_empty'));
      return;
    }

    const filteredOptions = options.map(opt => opt.trim()).filter(Boolean);
    if (filteredOptions.length < 2) {
      Alert.alert(t('server_modals.error'), t('polls.error_min_options'));
      return;
    }

    if (filteredOptions.length !== options.length) {
      Alert.alert(t('server_modals.error'), t('polls.error_empty_options'));
      return;
    }

    if (initialData && onUpdatePoll) {
      onUpdatePoll(trimmedQuestion, filteredOptions, multipleChoices, anonymous);
    } else {
      onCreatePoll(trimmedQuestion, filteredOptions, multipleChoices, anonymous);
    }
    
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleCancel}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
          <View style={{ backgroundColor: '#18181b', borderRadius: 16, width: '100%', maxWidth: 450, maxHeight: '85%', borderWidth: 1, borderColor: '#27272a', overflow: 'hidden' }}>
            
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#27272a' }}>
              <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>{initialData ? t('polls.edit_title') || 'Modifier le sondage' : t('polls.title')}</Text>
              <TouchableOpacity onPress={handleCancel} style={{ padding: 4 }}>
                <X size={20} color="#a1a1aa" />
              </TouchableOpacity>
            </View>

            {/* Scrollable Form Content */}
            <ScrollView style={{ padding: 18 }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
              
              {/* Question Input */}
              <View style={{ marginBottom: 18 }}>
                <Text style={{ color: '#a1a1aa', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8 }}>{t('polls.question')}</Text>
                <TextInput
                  value={question}
                  onChangeText={setQuestion}
                  placeholder={t('polls.question_placeholder')}
                  placeholderTextColor="#52525b"
                  multiline
                  style={{
                    backgroundColor: '#09090b',
                    color: 'white',
                    borderRadius: 10,
                    padding: 12,
                    fontSize: 14,
                    minHeight: 60,
                    borderWidth: 1,
                    borderColor: '#27272a',
                    textAlignVertical: 'top'
                  }}
                />
              </View>

              {/* Options Section */}
              <View style={{ marginBottom: 18 }}>
                <Text style={{ color: '#a1a1aa', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8 }}>{t('polls.options')}</Text>
                
                {options.map((option, index) => (
                  <View key={index} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#09090b', borderRadius: 10, borderWidth: 1, borderColor: '#27272a', paddingRight: 8 }}>
                      <TextInput
                        value={option}
                        onChangeText={(text) => handleOptionChange(text, index)}
                        placeholder={t('polls.option_placeholder', { index: index + 1 })}
                        placeholderTextColor="#52525b"
                        style={{
                          flex: 1,
                          color: 'white',
                          padding: 12,
                          fontSize: 14,
                        }}
                      />
                      {options.length > 2 && (
                        <TouchableOpacity onPress={() => handleRemoveOption(index)} style={{ padding: 8 }}>
                          <Trash2 size={16} color="#ef4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}

                {options.length < 10 && (
                  <TouchableOpacity 
                    onPress={handleAddOption}
                    style={{ 
                      flexDirection: 'row', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      padding: 12, 
                      backgroundColor: '#27272a', 
                      borderRadius: 10, 
                      marginTop: 6,
                      borderWidth: 1,
                      borderColor: '#3f3f46',
                      borderStyle: 'dashed'
                    }}
                  >
                    <Plus size={16} color="#818cf8" style={{ marginRight: 6 }} />
                    <Text style={{ color: '#818cf8', fontSize: 13, fontWeight: 'bold' }}>{t('polls.add_option')}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Multiple Choices Toggle */}
              <TouchableOpacity 
                onPress={() => setMultipleChoices(!multipleChoices)}
                style={{ 
                  flexDirection: 'row', 
                  alignItems: 'center', 
                  backgroundColor: '#09090b', 
                  padding: 14, 
                  borderRadius: 10, 
                  borderWidth: 1, 
                  borderColor: '#27272a',
                  marginBottom: 10
                }}
              >
                <View style={{ marginRight: 12 }}>
                  {multipleChoices ? (
                    <CheckSquare size={20} color="#6366f1" />
                  ) : (
                    <Square size={20} color="#52525b" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: 'white', fontSize: 14, fontWeight: 'bold' }}>{t('polls.multiple_choice')}</Text>
                  <Text style={{ color: '#71717a', fontSize: 11, marginTop: 2 }}>{t('polls.multiple_choice_desc')}</Text>
                </View>
              </TouchableOpacity>

              {/* Anonymous Toggle */}
              <TouchableOpacity 
                onPress={() => setAnonymous(!anonymous)}
                style={{ 
                  flexDirection: 'row', 
                  alignItems: 'center', 
                  backgroundColor: '#09090b', 
                  padding: 14, 
                  borderRadius: 10, 
                  borderWidth: 1, 
                  borderColor: '#27272a',
                  marginBottom: 10
                }}
              >
                <View style={{ marginRight: 12 }}>
                  {anonymous ? (
                    <CheckSquare size={20} color="#6366f1" />
                  ) : (
                    <Square size={20} color="#52525b" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: 'white', fontSize: 14, fontWeight: 'bold' }}>{t('polls.anonymous') || 'Sondage anonyme'}</Text>
                  <Text style={{ color: '#71717a', fontSize: 11, marginTop: 2 }}>{t('polls.anonymous_desc') || 'Les noms des votants ne seront pas affichés'}</Text>
                </View>
              </TouchableOpacity>

            </ScrollView>

            {/* Footer Buttons */}
            <View style={{ flexDirection: 'row', padding: 18, borderTopWidth: 1, borderTopColor: '#27272a', gap: 12, backgroundColor: '#09090b' }}>
              <TouchableOpacity 
                onPress={handleCancel}
                style={{ 
                  flex: 1, 
                  padding: 14, 
                  borderRadius: 10, 
                  borderWidth: 1, 
                  borderColor: '#27272a', 
                  alignItems: 'center',
                  backgroundColor: '#18181b'
                }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>{t('polls.cancel')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                onPress={handleSubmit}
                style={{ 
                  flex: 1, 
                  padding: 14, 
                  borderRadius: 10, 
                  backgroundColor: '#4f46e5', 
                  alignItems: 'center' 
                }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
                  {initialData ? t('polls.save') || 'Sauvegarder' : t('polls.create')}
                </Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
