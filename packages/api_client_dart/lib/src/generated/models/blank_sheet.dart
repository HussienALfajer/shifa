// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'frozen_clinic.dart';
import 'frozen_doctor.dart';
import 'print_image_url.dart';
import 'print_layout.dart';

part 'blank_sheet.g.dart';

@JsonSerializable()
class BlankSheet {
  const BlankSheet({
    required this.clinic,
    required this.doctor,
    required this.layout,
    required this.logo,
  });

  factory BlankSheet.fromJson(Map<String, Object?> json) =>
      _$BlankSheetFromJson(json);

  final FrozenClinic clinic;
  final FrozenDoctor doctor;
  final PrintLayout layout;
  @JsonKey(includeIfNull: true)
  final PrintImageUrl? logo;

  Map<String, Object?> toJson() => _$BlankSheetToJson(this);
}
