// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineChange _$OfflineChangeFromJson(Map<String, dynamic> json) =>
    OfflineChange(
      data: json['data'] == null
          ? null
          : OfflineChangeDataSealed.fromJson(
              json['data'] as Map<String, dynamic>,
            ),
      entity: $enumDecode(_$OfflineChangeEntityEnumMap, json['entity']),
      id: json['id'] as String,
      op: $enumDecode(_$OfflineChangeOpEnumMap, json['op']),
    );

Map<String, dynamic> _$OfflineChangeToJson(OfflineChange instance) =>
    <String, dynamic>{
      'data': instance.data,
      'entity': instance.entity,
      'id': instance.id,
      'op': instance.op,
    };

const _$OfflineChangeEntityEnumMap = {
  OfflineChangeEntity.doctor: 'doctor',
  OfflineChangeEntity.appointment: 'appointment',
  OfflineChangeEntity.patient: 'patient',
  OfflineChangeEntity.invoice: 'invoice',
  OfflineChangeEntity.receipt: 'receipt',
  OfflineChangeEntity.rate: 'rate',
  OfflineChangeEntity.service: 'service',
  OfflineChangeEntity.session: 'session',
};

const _$OfflineChangeOpEnumMap = {
  OfflineChangeOp.upsert: 'upsert',
  OfflineChangeOp.delete: 'delete',
};
