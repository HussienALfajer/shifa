// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reply.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Reply _$ReplyFromJson(Map<String, dynamic> json) => Reply(
  appointment: ReplyAppointment.fromJson(
    json['appointment'] as Map<String, dynamic>,
  ),
  at: DateTime.parse(json['at'] as String),
  handled: json['handled'] == null
      ? null
      : ReplyHandled.fromJson(json['handled'] as Map<String, dynamic>),
  id: json['id'] as String,
  kind: $enumDecode(_$ReplyKindEnumMap, json['kind']),
  patient: TaskPatient.fromJson(json['patient'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReplyToJson(Reply instance) => <String, dynamic>{
  'appointment': instance.appointment,
  'at': instance.at.toIso8601String(),
  'handled': instance.handled,
  'id': instance.id,
  'kind': instance.kind,
  'patient': instance.patient,
};

const _$ReplyKindEnumMap = {
  ReplyKind.cancelRequest: 'cancel_request',
  ReplyKind.unclear: 'unclear',
  ReplyKind.valueLate: 'late',
};
