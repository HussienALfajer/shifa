// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_ended.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewEnded _$ReviewEndedFromJson(Map<String, dynamic> json) => ReviewEnded(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  how: $enumDecode(_$ReviewEndHowEnumMap, json['how']),
);

Map<String, dynamic> _$ReviewEndedToJson(ReviewEnded instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'how': instance.how,
    };

const _$ReviewEndHowEnumMap = {
  ReviewEndHow.charge: 'charge',
  ReviewEndHow.reduce: 'reduce',
  ReviewEndHow.leave: 'leave',
  ReviewEndHow.gone: 'gone',
};
