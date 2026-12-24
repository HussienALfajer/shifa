// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_type.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicType _$PublicTypeFromJson(Map<String, dynamic> json) => PublicType(
  bring: json['bring'] as String?,
  fee: Fee.fromJson(json['fee'] as Map<String, dynamic>),
  hint: $enumDecodeNullable(_$TypeHintEnumMap, json['hint']),
  id: json['id'] as String,
  minutes: (json['minutes'] as num).toInt(),
  name: json['name'] as String,
);

Map<String, dynamic> _$PublicTypeToJson(PublicType instance) =>
    <String, dynamic>{
      'bring': instance.bring,
      'fee': instance.fee,
      'hint': instance.hint,
      'id': instance.id,
      'minutes': instance.minutes,
      'name': instance.name,
    };

const _$TypeHintEnumMap = {
  TypeHint.first: 'first',
  TypeHint.followUp: 'follow_up',
};
