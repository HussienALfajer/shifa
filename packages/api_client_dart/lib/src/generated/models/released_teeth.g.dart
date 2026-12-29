// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'released_teeth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReleasedTeeth _$ReleasedTeethFromJson(Map<String, dynamic> json) =>
    ReleasedTeeth(
      changes: (json['changes'] as List<dynamic>)
          .map((e) => TeethChange.fromJson(e as Map<String, dynamic>))
          .toList(),
      release: Release.fromJson(json['release'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ReleasedTeethToJson(ReleasedTeeth instance) =>
    <String, dynamic>{'changes': instance.changes, 'release': instance.release};
