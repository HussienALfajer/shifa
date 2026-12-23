// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_conflict.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitConflict _$VisitConflictFromJson(Map<String, dynamic> json) =>
    VisitConflict(
      linkId: json['linkId'] as String,
      server: VisitSectionSaved.fromJson(
        json['server'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$VisitConflictToJson(VisitConflict instance) =>
    <String, dynamic>{'linkId': instance.linkId, 'server': instance.server};
