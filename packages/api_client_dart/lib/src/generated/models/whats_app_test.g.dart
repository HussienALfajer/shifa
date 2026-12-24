// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_test.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppTest _$WhatsAppTestFromJson(Map<String, dynamic> json) => WhatsAppTest(
  id: json['id'] as String,
  keyword: json['keyword'] as String,
  phone: json['phone'] as String,
  phoneMasked: json['phoneMasked'] as String,
  state: $enumDecode(_$WhatsAppTestStateEnumMap, json['state']),
  text: json['text'] as String,
);

Map<String, dynamic> _$WhatsAppTestToJson(WhatsAppTest instance) =>
    <String, dynamic>{
      'id': instance.id,
      'keyword': instance.keyword,
      'phone': instance.phone,
      'phoneMasked': instance.phoneMasked,
      'state': instance.state,
      'text': instance.text,
    };

const _$WhatsAppTestStateEnumMap = {
  WhatsAppTestState.waitingOptIn: 'waiting_opt_in',
  WhatsAppTestState.sending: 'sending',
  WhatsAppTestState.sent: 'sent',
  WhatsAppTestState.delivered: 'delivered',
  WhatsAppTestState.failed: 'failed',
};
