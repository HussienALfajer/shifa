// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_copy_tooth.dart';
import 'mouth_copy_wide.dart';
import 'mouth_listener.dart';

part 'mouth_copy.g.dart';

@JsonSerializable()
class MouthCopy {
  const MouthCopy({
    required this.clinicName,
    required this.doctorName,
    required this.takenOn,
    required this.teeth,
    required this.to,
    required this.whole,
  });

  factory MouthCopy.fromJson(Map<String, Object?> json) =>
      _$MouthCopyFromJson(json);

  final String clinicName;
  final String doctorName;
  final String takenOn;
  final List<MouthCopyTooth> teeth;
  final MouthListener to;
  final List<MouthCopyWide> whole;

  Map<String, Object?> toJson() => _$MouthCopyToJson(this);
}
