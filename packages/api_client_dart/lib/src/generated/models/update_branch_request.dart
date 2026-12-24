// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'geo_pin.dart';
import 'iana_time_zone.dart';

part 'update_branch_request.g.dart';

@JsonSerializable()
class UpdateBranchRequest {
  const UpdateBranchRequest({
    this.address,
    this.areaId,
    this.cityId,
    this.expectedUpdatedAt,
    this.landmark,
    this.name,
    this.phone,
    this.pin,
    this.publicPhone,
    this.timeZone,
  });

  factory UpdateBranchRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateBranchRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? address;
  @JsonKey(includeIfNull: false)
  final String? areaId;
  @JsonKey(includeIfNull: false)
  final String? cityId;
  @JsonKey(includeIfNull: false)
  final DateTime? expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final String? landmark;
  @JsonKey(includeIfNull: false)
  final String? name;
  @JsonKey(includeIfNull: false)
  final String? phone;
  @JsonKey(includeIfNull: false)
  final GeoPin? pin;
  @JsonKey(includeIfNull: false)
  final String? publicPhone;
  @JsonKey(includeIfNull: false)
  final IanaTimeZone? timeZone;

  Map<String, Object?> toJson() => _$UpdateBranchRequestToJson(this);
}
