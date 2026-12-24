// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'place_review.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlaceReview _$PlaceReviewFromJson(Map<String, dynamic> json) => PlaceReview(
  after: PlaceDetails.fromJson(json['after'] as Map<String, dynamic>),
  before: json['before'] == null
      ? null
      : PlaceDetails.fromJson(json['before'] as Map<String, dynamic>),
  branch: json['branch'] as String,
  changedAt: DateTime.parse(json['changedAt'] as String),
  changedBy: json['changedBy'] as String?,
  city: json['city'] as String?,
  clinic: json['clinic'] as String,
  decided: json['decided'] == null
      ? null
      : AlreadyDecided.fromJson(json['decided'] as Map<String, dynamic>),
  id: json['id'] as String,
  note: json['note'] as String?,
  state: $enumDecode(_$PlaceCheckStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PlaceReviewToJson(PlaceReview instance) =>
    <String, dynamic>{
      'after': instance.after,
      'before': instance.before,
      'branch': instance.branch,
      'changedAt': instance.changedAt.toIso8601String(),
      'changedBy': instance.changedBy,
      'city': instance.city,
      'clinic': instance.clinic,
      'decided': instance.decided,
      'id': instance.id,
      'note': instance.note,
      'state': instance.state,
      'version': instance.version,
    };

const _$PlaceCheckStateEnumMap = {
  PlaceCheckState.waiting: 'waiting',
  PlaceCheckState.checked: 'checked',
  PlaceCheckState.returned: 'returned',
};
