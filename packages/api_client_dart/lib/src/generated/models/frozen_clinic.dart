// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_logo.dart';

part 'frozen_clinic.g.dart';

@JsonSerializable()
class FrozenClinic {
  const FrozenClinic({
    required this.address,
    required this.footer,
    required this.logo,
    required this.name,
    required this.phones,
    required this.secondLine,
  });

  factory FrozenClinic.fromJson(Map<String, Object?> json) =>
      _$FrozenClinicFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  @JsonKey(includeIfNull: true)
  final String? footer;
  @JsonKey(includeIfNull: true)
  final PrintLogo? logo;
  final String name;
  final List<String> phones;
  @JsonKey(includeIfNull: true)
  final String? secondLine;

  Map<String, Object?> toJson() => _$FrozenClinicToJson(this);
}
