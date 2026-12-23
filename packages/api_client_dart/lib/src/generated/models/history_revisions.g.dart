// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_revisions.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryRevisions _$HistoryRevisionsFromJson(Map<String, dynamic> json) =>
    HistoryRevisions(
      revisions: (json['revisions'] as List<dynamic>)
          .map((e) => HistoryRevision.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$HistoryRevisionsToJson(HistoryRevisions instance) =>
    <String, dynamic>{'revisions': instance.revisions};
