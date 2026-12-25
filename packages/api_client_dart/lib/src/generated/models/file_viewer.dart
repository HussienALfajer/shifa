// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_way.dart';
import 'person_relation.dart';

part 'file_viewer.g.dart';

@JsonSerializable()
class FileViewer {
  const FileViewer({
    required this.clinics,
    required this.id,
    required this.name,
    required this.relation,
    required this.since,
    required this.way,
  });

  factory FileViewer.fromJson(Map<String, Object?> json) =>
      _$FileViewerFromJson(json);

  final List<String> clinics;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? name;
  final PersonRelation relation;
  final DateTime since;
  final ConsentWay way;

  Map<String, Object?> toJson() => _$FileViewerToJson(this);
}
