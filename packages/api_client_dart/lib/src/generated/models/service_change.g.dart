// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceChange _$ServiceChangeFromJson(Map<String, dynamic> json) =>
    ServiceChange(
      at: DateTime.parse(json['at'] as String),
      branchId: json['branchId'] as String?,
      byName: json['byName'] as String?,
      from: json['from'] == null
          ? null
          : Money.fromJson(json['from'] as Map<String, dynamic>),
      kind: $enumDecode(_$ServiceChangeKindEnumMap, json['kind']),
      to: json['to'] == null
          ? null
          : Money.fromJson(json['to'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ServiceChangeToJson(ServiceChange instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'branchId': instance.branchId,
      'byName': instance.byName,
      'from': instance.from,
      'kind': instance.kind,
      'to': instance.to,
    };

const _$ServiceChangeKindEnumMap = {
  ServiceChangeKind.created: 'created',
  ServiceChangeKind.price: 'price',
  ServiceChangeKind.branchPrice: 'branch_price',
  ServiceChangeKind.currency: 'currency',
  ServiceChangeKind.deactivated: 'deactivated',
  ServiceChangeKind.reactivated: 'reactivated',
};
