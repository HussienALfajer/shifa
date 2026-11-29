// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merge_joined_doctor.g.dart';

@JsonSerializable()
class MergeJoinedDoctor {
  const MergeJoinedDoctor({required this.name});

  factory MergeJoinedDoctor.fromJson(Map<String, Object?> json) =>
      _$MergeJoinedDoctorFromJson(json);

  final String name;

  Map<String, Object?> toJson() => _$MergeJoinedDoctorToJson(this);
}
