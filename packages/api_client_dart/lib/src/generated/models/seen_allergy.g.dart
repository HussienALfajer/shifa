// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'seen_allergy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SeenAllergy _$SeenAllergyFromJson(Map<String, dynamic> json) => SeenAllergy(
  historyItemId: json['historyItemId'] as String,
  revision: (json['revision'] as num).toInt(),
);

Map<String, dynamic> _$SeenAllergyToJson(SeenAllergy instance) =>
    <String, dynamic>{
      'historyItemId': instance.historyItemId,
      'revision': instance.revision,
    };
