// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';

part 'favourite_drug_request.g.dart';

@JsonSerializable()
class FavouriteDrugRequest {
  const FavouriteDrugRequest({required this.dose});

  factory FavouriteDrugRequest.fromJson(Map<String, Object?> json) =>
      _$FavouriteDrugRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final Dose? dose;

  Map<String, Object?> toJson() => _$FavouriteDrugRequestToJson(this);
}
