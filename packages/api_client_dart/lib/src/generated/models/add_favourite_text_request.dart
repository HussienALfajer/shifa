// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'add_favourite_text_request.g.dart';

@JsonSerializable()
class AddFavouriteTextRequest {
  const AddFavouriteTextRequest({required this.text});

  factory AddFavouriteTextRequest.fromJson(Map<String, Object?> json) =>
      _$AddFavouriteTextRequestFromJson(json);

  final String text;

  Map<String, Object?> toJson() => _$AddFavouriteTextRequestToJson(this);
}
