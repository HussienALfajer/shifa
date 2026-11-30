// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'iana_time_zone.dart';

part 'create_branch_request.g.dart';

@JsonSerializable()
class CreateBranchRequest {
  const CreateBranchRequest({
    required this.name,
    this.address,
    this.areaId,
    this.cityId,
    this.phone,
    this.timeZone,
  });

  factory CreateBranchRequest.fromJson(Map<String, Object?> json) =>
      _$CreateBranchRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? address;
  @JsonKey(includeIfNull: false)
  final String? areaId;
  @JsonKey(includeIfNull: false)
  final String? cityId;
  final String name;
  @JsonKey(includeIfNull: false)
  final String? phone;
  @JsonKey(includeIfNull: false)
  final IanaTimeZone? timeZone;

  Map<String, Object?> toJson() => _$CreateBranchRequestToJson(this);
}
