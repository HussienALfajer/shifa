// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'release.dart';
import 'teeth_change.dart';

part 'released_teeth.g.dart';

@JsonSerializable()
class ReleasedTeeth {
  const ReleasedTeeth({required this.changes, required this.release});

  factory ReleasedTeeth.fromJson(Map<String, Object?> json) =>
      _$ReleasedTeethFromJson(json);

  final List<TeethChange> changes;
  final Release release;

  Map<String, Object?> toJson() => _$ReleasedTeethToJson(this);
}
