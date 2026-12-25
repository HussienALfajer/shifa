// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'found_doctor.dart';

part 'favourite.g.dart';

@JsonSerializable()
class Favourite {
  const Favourite({
    required this.address,
    required this.clinicName,
    required this.doctor,
    required this.doctorName,
    required this.slug,
  });

  factory Favourite.fromJson(Map<String, Object?> json) =>
      _$FavouriteFromJson(json);

  final String address;
  final String clinicName;
  @JsonKey(includeIfNull: true)
  final FoundDoctor? doctor;
  final String doctorName;
  final String slug;

  Map<String, Object?> toJson() => _$FavouriteToJson(this);
}
