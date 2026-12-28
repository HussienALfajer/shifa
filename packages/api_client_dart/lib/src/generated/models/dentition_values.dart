// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dentition.dart';
import 'tooth_number.dart';

part 'dentition_values.g.dart';

@JsonSerializable()
class DentitionValues {
  const DentitionValues({required this.dentition, required this.milkTeeth});

  factory DentitionValues.fromJson(Map<String, Object?> json) =>
      _$DentitionValuesFromJson(json);

  final Dentition dentition;
  final List<ToothNumber> milkTeeth;

  Map<String, Object?> toJson() => _$DentitionValuesToJson(this);
}
